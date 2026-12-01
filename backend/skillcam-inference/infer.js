import { spawn, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { rmSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import * as tf from '@tensorflow/tfjs';
import ffmpegPath from 'ffmpeg-static';
import ffprobe from 'ffprobe-static';
import jpeg from 'jpeg-js';

const originalConsoleLog = console.log;

function readInput() {
  return new Promise((resolve, reject) => {
    const lines = readline.createInterface({ input: process.stdin });
    let input = '';
    lines.on('line', (line) => { input += line; });
    lines.on('close', () => {
      try {
        resolve(JSON.parse(input));
      } catch (error) {
        reject(error);
      }
    });
  });
}

function probeDuration(videoPath) {
  const result = spawnSync(ffprobe.path, [
    '-v', 'error',
    '-show_entries', 'format=duration:stream=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1',
    videoPath,
  ], { encoding: 'utf8', timeout: 15000 });

  if (result.error || result.status !== 0) {
    throw new Error('Could not inspect the submitted video.');
  }

  for (const line of result.stdout.split(/\r?\n/)) {
    const duration = Number(line.trim());
    if (Number.isFinite(duration) && duration > 0) {
      return duration;
    }
  }
  return null;
}

function decodeDuration(videoPath) {
  const result = spawnSync(ffmpegPath, [
    '-v', 'info',
    '-i', videoPath,
    '-f', 'null',
    '-',
  ], { encoding: 'utf8', timeout: 30000 });

  if (result.error || result.status !== 0) {
    return null;
  }

  const matches = [...(result.stderr || '').matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  if (matches.length === 0) {
    return null;
  }

  const last = matches[matches.length - 1];
  const duration = Number(last[1]) * 3600 + Number(last[2]) * 60 + Number(last[3]);
  return Number.isFinite(duration) && duration > 0 ? duration : null;
}

function ensurePlayableVideo(videoPath) {
  const directDuration = probeDuration(videoPath);
  if (directDuration !== null) {
    return { videoPath, duration: directDuration, cleanup: () => {} };
  }

  const ext = path.extname(videoPath) || '.webm';
  const fixedPath = path.join(tmpdir(), `skillcam-fixed-${randomUUID()}${ext}`);
  const cleanup = () => {
    try {
      rmSync(fixedPath, { force: true });
    } catch {
      // Ignore cleanup errors for temp file
    }
  };

  const remux = spawnSync(ffmpegPath, [
    '-y',
    '-v', 'error',
    '-i', videoPath,
    '-c', 'copy',
    fixedPath,
  ], { encoding: 'utf8', timeout: 30000 });

  if (!remux.error && remux.status === 0) {
    const remuxedDuration = probeDuration(fixedPath);
    if (remuxedDuration !== null) {
      return { videoPath: fixedPath, duration: remuxedDuration, cleanup };
    }
  }

  cleanup();

  const decodedDuration = decodeDuration(videoPath);
  if (decodedDuration !== null) {
    return { videoPath, duration: decodedDuration, cleanup: () => {} };
  }

  throw new Error('The submitted video has no valid duration.');
}

function encodeJpeg(rgb, imageSize) {
  const rgba = new Uint8Array(imageSize * imageSize * 4);
  for (let source = 0, target = 0; source < rgb.length; source += 3, target += 4) {
    rgba[target] = rgb[source];
    rgba[target + 1] = rgb[source + 1];
    rgba[target + 2] = rgb[source + 2];
    rgba[target + 3] = 255;
  }
  const encoded = jpeg.encode({ data: rgba, width: imageSize, height: imageSize }, 75);
  return `data:image/jpeg;base64,${encoded.data.toString('base64')}`;
}

async function loadModel(input) {
  const [modelText, metadataText, weightDataBuffer] = await Promise.all([
    readFile(input.model_path, 'utf8'),
    readFile(input.metadata_path, 'utf8'),
    readFile(input.weights_path),
  ]);
  const modelJson = JSON.parse(modelText);
  const metadata = JSON.parse(metadataText);
  const labels = metadata.labels;
  const imageSize = Number(metadata.imageSize || 224);

  if (
    !modelJson.modelTopology
    || !Array.isArray(modelJson.weightsManifest)
    || !Array.isArray(labels)
    || labels.length < 2
    || !Number.isInteger(imageSize)
    || imageSize < 16
    || imageSize > 1024
  ) {
    throw new Error('The configured Teachable Machine model is invalid.');
  }

  const weightSpecs = modelJson.weightsManifest.flatMap((group) => group.weights || []);
  if (weightSpecs.length === 0) {
    throw new Error('The configured model contains no weights.');
  }

  const weightData = weightDataBuffer.buffer.slice(
    weightDataBuffer.byteOffset,
    weightDataBuffer.byteOffset + weightDataBuffer.byteLength,
  );
  const model = await tf.loadLayersModel(tf.io.fromMemory({
    modelTopology: modelJson.modelTopology,
    weightSpecs,
    weightData,
  }));

  return { model, labels, imageSize };
}

async function predict(model, rgb, imageSize) {
  const input = tf.tidy(() => tf.tensor3d(
    new Uint8Array(rgb),
    [imageSize, imageSize, 3],
  ).toFloat().div(127.5).sub(1).expandDims(0));
  const output = model.predict(input);
  const probabilities = Array.from(await (Array.isArray(output) ? output[0] : output).data());
  input.dispose();
  if (Array.isArray(output)) output.forEach((tensor) => tensor.dispose());
  else output.dispose();
  return probabilities;
}

async function infer(input) {
  const durationSeconds = Number(input.duration_seconds);
  if (!Number.isFinite(durationSeconds) || durationSeconds < 5 || durationSeconds > 300) {
    throw new Error('Assessment duration is outside the supported range.');
  }

  const { videoPath, duration: videoDuration, cleanup } = ensurePlayableVideo(input.video_path);
  const resolvedInput = { ...input, video_path: videoPath };
  try {
    if (videoDuration > durationSeconds + 2) {
      throw new Error('The submitted video is longer than the assessment allows.');
    }

  await tf.setBackend('cpu');
  await tf.ready();
  const { model, labels, imageSize } = await loadModel(input);
  const steps = Array.isArray(input.sop_steps) ? input.sop_steps : [];
  const targetLabel = input.target_label || labels[0];
  if (steps.some((step) => !labels.includes(step)) || (!steps.length && !labels.includes(targetLabel))) {
    model.dispose();
    throw new Error('The assessment labels do not match the configured model.');
  }

  const fps = 2;
  const frameBytes = imageSize * imageSize * 3;
  const frameConfidences = [];
  const timeline = [];
  const snapshots = [];
  const stagesCaptured = new Set();
  let peakConfidence = -1;
  let peakSnapshot = null;
  let currentStep = 0;
  let consecutiveStepFrames = 0;
  let smoothedConfidence = null;
  let frameCount = 0;
  let lastFrameRgb = null;
  let pending = Buffer.alloc(0);
  let processError = null;
  let processing = Promise.resolve();

  const captureSnapshot = (stage, timeSec, rgb) => {
    if (stagesCaptured.has(stage)) return;
    stagesCaptured.add(stage);
    snapshots.push({
      stage,
      time_sec: Number(timeSec.toFixed(1)),
      image: encodeJpeg(rgb, imageSize),
    });
  };

  const processFrame = async (rgb) => {
    lastFrameRgb = Buffer.from(rgb);
    const probabilities = await predict(model, rgb, imageSize);
    if (probabilities.length !== labels.length) {
      throw new Error('The configured model output does not match its labels.');
    }

    const bestIndex = probabilities.reduce(
      (best, value, index, values) => value > values[best] ? index : best,
      0,
    );
    const bestLabel = labels[bestIndex];
    const timeSec = frameCount / fps;
    const activeLabel = steps.length ? steps[currentStep] : targetLabel;
    const activeIndex = labels.indexOf(activeLabel);
    const confidence = probabilities[activeIndex] * 100;
    smoothedConfidence = smoothedConfidence === null
      ? confidence
      : (smoothedConfidence * 0.35 + confidence * 0.65);
    const roundedConfidence = Math.round(smoothedConfidence * 10) / 10;

    frameConfidences.push(roundedConfidence);
    timeline.push({
      t: Number(timeSec.toFixed(1)),
      label: bestLabel,
      confidence: Math.round(probabilities[bestIndex] * 1000) / 10,
    });

    if (frameCount === 0) captureSnapshot('Beginning Stage', timeSec, rgb);
    if (!stagesCaptured.has('Operation Stage') && timeSec >= durationSeconds * 0.45) {
      captureSnapshot('Operation Stage', timeSec, rgb);
    }
    if (!stagesCaptured.has('Ending Stage') && timeSec >= durationSeconds * 0.8) {
      captureSnapshot('Ending Stage', timeSec, rgb);
    }
    if (roundedConfidence > peakConfidence) {
      peakConfidence = roundedConfidence;
      peakSnapshot = {
        stage: 'Highest Confidence',
        time_sec: Number(timeSec.toFixed(1)),
        image: encodeJpeg(rgb, imageSize),
      };
    }

    if (steps.length) {
      if (bestLabel === steps[currentStep]) {
        consecutiveStepFrames += 1;
        if (consecutiveStepFrames >= 3 && currentStep < steps.length - 1) {
          currentStep += 1;
          consecutiveStepFrames = 0;
          smoothedConfidence = null;
        }
      } else {
        consecutiveStepFrames = 0;
      }
    }
    frameCount += 1;
  };

  const filter = `fps=${fps},scale=${imageSize}:${imageSize}:force_original_aspect_ratio=increase:flags=bilinear,crop=${imageSize}:${imageSize}`;
  const ffmpeg = spawn(ffmpegPath, [
    '-v', 'error',
    '-i', resolvedInput.video_path,
    '-t', String(durationSeconds + 1),
    '-vf', filter,
    '-an', '-sn',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgb24',
    'pipe:1',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  ffmpeg.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
  ffmpeg.stdout.on('data', (chunk) => {
    processing = processing.then(async () => {
      pending = Buffer.concat([pending, chunk]);
      while (pending.length >= frameBytes) {
        const frame = pending.subarray(0, frameBytes);
        pending = pending.subarray(frameBytes);
        await processFrame(frame);
      }
    }).catch((error) => {
      processError = error;
      ffmpeg.kill();
    });
  });

  const exitCode = await new Promise((resolve, reject) => {
    ffmpeg.once('error', reject);
    ffmpeg.once('close', resolve);
  });
  await processing;
  model.dispose();

  if (processError) throw processError;
  if (exitCode !== 0) {
    if (stderr.trim()) console.error(stderr.trim());
    throw new Error('Could not decode the submitted video.');
  }
  if (pending.length !== 0 || frameCount < 5) {
    throw new Error('The submitted video did not contain enough readable frames.');
  }

  if (!stagesCaptured.has('Ending Stage')) {
    const finalSnapshot = timeline.length ? timeline[timeline.length - 1] : null;
    if (finalSnapshot) {
      let finalFrame = lastFrameRgb;
      try {
        finalFrame = await getFrameAtEnd(resolvedInput, imageSize, frameBytes, videoDuration);
      } catch (error) {
        // Proof extraction is supplementary; preserve the completed model score
        // and use the final frame already decoded for inference as a fallback.
        if (!finalFrame) throw error;
      }
      captureSnapshot('Ending Stage', finalSnapshot.t, finalFrame);
    }
  }
  if (peakSnapshot && !stagesCaptured.has('Highest Confidence')) {
    snapshots.push(peakSnapshot);
  }

  return {
    frame_confidences: frameConfidences,
    timeline,
    snapshots: snapshots.slice(0, 5),
    evidence_image: peakSnapshot?.image || snapshots[0]?.image || null,
    frame_count: frameCount,
    inference_fps: fps,
  };
  } finally {
    cleanup();
  }
}

async function extractSnapshots(input) {
  const durationSeconds = Number(input.duration_seconds);
  if (!Number.isFinite(durationSeconds) || durationSeconds < 5 || durationSeconds > 300) {
    throw new Error('Assessment duration is outside the supported range.');
  }
  const { videoPath, duration: videoDuration, cleanup } = ensurePlayableVideo(input.video_path);
  const resolvedInput = { ...input, video_path: videoPath };
  try {
    if (videoDuration > durationSeconds + 2) {
      throw new Error('The submitted video is longer than the assessment allows.');
    }

  const imageSize = 224;
  const frameBytes = imageSize * imageSize * 3;
  const actualDuration = Math.max(1, Math.min(durationSeconds, videoDuration));
  const fps = Math.min(1, 11 / actualDuration);
  const snapshots = [];
  let pending = Buffer.alloc(0);
  let frameCount = 0;
  let stderr = '';
  let processError = null;
  let processing = Promise.resolve();
  const filter = `fps=${fps},scale=${imageSize}:${imageSize}:force_original_aspect_ratio=increase:flags=bilinear,crop=${imageSize}:${imageSize}`;
  const ffmpeg = spawn(ffmpegPath, [
    '-v', 'error',
    '-i', resolvedInput.video_path,
    '-t', String(durationSeconds + 1),
    '-vf', filter,
    '-an', '-sn',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgb24',
    'pipe:1',
  ], { stdio: ['ignore', 'pipe', 'pipe'] });
  ffmpeg.stderr.on('data', (chunk) => { stderr += chunk.toString(); });
  ffmpeg.stdout.on('data', (chunk) => {
    processing = processing.then(() => {
      pending = Buffer.concat([pending, chunk]);
      while (pending.length >= frameBytes) {
        const rgb = pending.subarray(0, frameBytes);
        pending = pending.subarray(frameBytes);
        const timeSec = frameCount / fps;
        snapshots.push({
          stage: `Video Frame ${frameCount + 1}`,
          time_sec: Number(timeSec.toFixed(1)),
          image: encodeJpeg(rgb, imageSize),
        });
        frameCount += 1;
      }
    }).catch((error) => {
      processError = error;
      ffmpeg.kill();
    });
  });

  const exitCode = await new Promise((resolve, reject) => {
    ffmpeg.once('error', reject);
    ffmpeg.once('close', resolve);
  });
  await processing;
  if (processError) throw processError;
  if (exitCode !== 0 || pending.length !== 0 || snapshots.length === 0) {
    if (stderr.trim()) console.error(stderr.trim());
    throw new Error('Could not extract proof frames from the submitted video.');
  }

  return { snapshots, frame_count: frameCount };
  } finally {
    cleanup();
  }
}

async function getFrameAtEnd(input, imageSize, frameBytes, videoDuration) {
  const endTime = Math.max(0, Math.min(videoDuration, Number(input.duration_seconds)) - 0.5);
  const result = spawnSync(ffmpegPath, [
    '-v', 'error',
    '-ss', String(endTime),
    '-i', input.video_path,
    '-frames:v', '1',
    '-vf', `scale=${imageSize}:${imageSize}:force_original_aspect_ratio=increase:flags=bilinear,crop=${imageSize}:${imageSize}`,
    '-f', 'rawvideo',
    '-pix_fmt', 'rgb24',
    'pipe:1',
  ], { encoding: 'buffer', timeout: 15000, maxBuffer: frameBytes * 2 });
  if (result.error || result.status !== 0 || result.stdout.length !== frameBytes) {
    throw new Error('Could not extract final proof frame.');
  }
  return result.stdout;
}

export { extractSnapshots, infer };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log = (...args) => console.error(...args);
  try {
    const input = await readInput();
    const result = input.action === 'extract'
      ? await extractSnapshots(input)
      : await infer(input);
    originalConsoleLog(JSON.stringify(result));
  } catch (error) {
    console.error(error?.stack || error);
    process.exitCode = 1;
  }
}
