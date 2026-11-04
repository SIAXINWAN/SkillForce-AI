import * as tf from '@tensorflow/tfjs';

// How often a webcam frame is analysed (ms)
export const SAMPLE_INTERVAL_MS = 200;

// Loaded models are cached so a retake does not download the files again
const modelCache = new Map();

export async function loadSkillCamModel(modelUrl, metadataUrl) {
  if (modelCache.has(modelUrl)) return modelCache.get(modelUrl);

  try {
    await tf.ready();
    const token = localStorage.getItem('token');
    const requestInit = token
      ? { headers: { Authorization: `Bearer ${token}` } }
      : undefined;

    const [model, meta] = await Promise.all([
      tf.loadLayersModel(modelUrl, requestInit ? { requestInit } : undefined),
      fetch(metadataUrl, requestInit).then((r) => {
        if (!r.ok) throw new Error('metadata request failed');
        return r.json();
      }),
    ]);

    const loaded = { model, labels: meta.labels, imageSize: meta.imageSize || 224 };
    modelCache.set(modelUrl, loaded);
    return loaded;
  } catch {
    throw new Error('Failed to load the AI model files. Please contact the administrator.');
  }
}

// Returns the probability of every label for the current video frame
export async function predictFrame({ model, imageSize }, video) {
  const output = tf.tidy(() => {
    return model.predict(preprocessFrame(video, imageSize));
  });

  const data = await output.data();
  output.dispose();
  return Array.from(data);
}

// This is shared by training, exported-model tests, and the SkillCam runner.
export function preprocessFrame(source, imageSize = 224) {
  const img = tf.browser.fromPixels(source);
  const [h, w] = img.shape;
  const size = Math.min(h, w);
  const top = Math.floor((h - size) / 2);
  const left = Math.floor((w - size) / 2);
  const cropped = img.slice([top, left, 0], [size, size, 3]);
  return tf.image.resizeBilinear(cropped, [imageSize, imageSize]).div(127.5).sub(1).expandDims(0);
}