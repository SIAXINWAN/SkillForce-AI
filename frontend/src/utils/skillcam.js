import * as tf from '@tensorflow/tfjs';

// How often a webcam frame is analysed (ms)
export const SAMPLE_INTERVAL_MS = 200;

// Loaded models are cached so a retake does not download the files again
const modelCache = new Map();

export async function loadSkillCamModel(modelUrl, metadataUrl) {
  if (modelCache.has(modelUrl)) return modelCache.get(modelUrl);

  try {
    await tf.ready();

    const [model, meta] = await Promise.all([
      tf.loadLayersModel(modelUrl),
      fetch(metadataUrl).then((r) => {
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
    // Center-crop to a square, resize, then normalize to [-1, 1] (Teachable Machine format)
    const img = tf.browser.fromPixels(video);
    const [h, w] = img.shape;
    const size = Math.min(h, w);
    const top = Math.floor((h - size) / 2);
    const left = Math.floor((w - size) / 2);
    const cropped = img.slice([top, left, 0], [size, size, 3]);
    const resized = tf.image.resizeBilinear(cropped, [imageSize, imageSize]);
    const input = resized.div(127.5).sub(1).expandDims(0);
    return model.predict(input);
  });

  const data = await output.data();
  output.dispose();
  return Array.from(data);
}