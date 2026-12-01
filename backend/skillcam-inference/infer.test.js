import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as tf from '@tensorflow/tfjs';
import ffmpegPath from 'ffmpeg-static';
import { extractSnapshots, infer } from './infer.js';

async function createVideo(durationSeconds) {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'skillcam-inference-'));
  const videoPath = path.join(directory, 'synthetic.mp4');
  const result = spawnSync(ffmpegPath, [
    '-v', 'error',
    '-f', 'lavfi',
    '-i', `color=c=red:s=224x224:r=2:d=${durationSeconds}`,
    '-c:v', 'mpeg4',
    '-pix_fmt', 'yuv420p',
    videoPath,
  ], { encoding: 'utf8', timeout: 30000 });

  if (result.error || result.status !== 0) {
    await rm(directory, { recursive: true, force: true });
    throw result.error || new Error(result.stderr || 'Could not create synthetic test video.');
  }
  return { directory, videoPath };
}

test('extracts timestamped proof frames from a video on the server', async (t) => {
  const { directory, videoPath } = await createVideo(5);
  t.after(() => rm(directory, { recursive: true, force: true }));

  const result = await extractSnapshots({ video_path: videoPath, duration_seconds: 5 });

  assert.ok(result.snapshots.length > 0);
  assert.ok(result.snapshots.every((frame) => frame.time_sec >= 0 && frame.time_sec <= 5));
  assert.match(result.snapshots[0].image, /^data:image\/jpeg;base64,/);
});

test('rejects a video that exceeds the configured assessment duration', async (t) => {
  const { directory, videoPath } = await createVideo(8);
  t.after(() => rm(directory, { recursive: true, force: true }));

  await assert.rejects(
    extractSnapshots({ video_path: videoPath, duration_seconds: 5 }),
    /longer than the assessment allows/
  );
});

test('runs Teachable Machine inference from the uploaded video server-side', async (t) => {
  const { directory, videoPath } = await createVideo(5);
  t.after(() => rm(directory, { recursive: true, force: true }));

  await tf.setBackend('cpu');
  await tf.ready();
  const model = tf.sequential();
  model.add(tf.layers.conv2d({
    filters: 2,
    kernelSize: 1,
    activation: 'relu',
    inputShape: [224, 224, 3],
  }));
  model.add(tf.layers.flatten());
  model.add(tf.layers.dense({ units: 2, activation: 'softmax' }));
  let artifacts;
  await model.save({
    save: async (modelArtifacts) => {
      artifacts = modelArtifacts;
      return {
        modelArtifactsInfo: {
          dateSaved: new Date(),
          modelTopologyType: 'JSON',
          modelTopologyBytes: 0,
          weightSpecsBytes: 0,
          weightDataBytes: modelArtifacts.weightData.byteLength,
        },
      };
    },
  });
  model.dispose();

  const modelPath = path.join(directory, 'model.json');
  const metadataPath = path.join(directory, 'metadata.json');
  const weightsPath = path.join(directory, 'weights.bin');
  const modelJson = {
    modelTopology: artifacts.modelTopology,
    weightsManifest: [{ paths: ['weights.bin'], weights: artifacts.weightSpecs }],
  };
  await Promise.all([
    writeFile(modelPath, JSON.stringify(modelJson)),
    writeFile(metadataPath, JSON.stringify({ labels: ['target', 'other'], imageSize: 224 })),
    writeFile(weightsPath, Buffer.from(artifacts.weightData)),
  ]);

  const input = {
    video_path: videoPath,
    model_path: modelPath,
    metadata_path: metadataPath,
    weights_path: weightsPath,
    target_label: 'target',
    sop_steps: [],
    duration_seconds: 5,
  };
  const result = await infer(input);

  assert.ok(result.frame_confidences.length >= 5);
  assert.equal(result.timeline.length, result.frame_confidences.length);
  assert.ok(result.snapshots.length > 0);
  assert.ok(result.frame_confidences.every((confidence) => Number.isFinite(confidence)));

  const cliResult = spawnSync(process.execPath, [fileURLToPath(new URL('./infer.js', import.meta.url))], {
    input: JSON.stringify(input),
    encoding: 'utf8',
    timeout: 30000,
  });
  assert.equal(cliResult.status, 0, cliResult.stderr);
  assert.ok(JSON.parse(cliResult.stdout).frame_count >= 5);
});
