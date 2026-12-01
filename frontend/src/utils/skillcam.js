import * as tf from '@tensorflow/tfjs';

// How often a webcam frame is analysed (ms)
export const SAMPLE_INTERVAL_MS = 200;

// Cache the in-flight load as well as the resolved model. This lets the
// assessment confirmation screen preload the model without the runner
// starting a duplicate download when it mounts.
const modelCache = new Map();

export async function loadSkillCamModel(modelUrl, metadataUrl) {
  if (modelCache.has(modelUrl)) return modelCache.get(modelUrl);

  const loadPromise = (async () => {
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

      // Compile the prediction graph before the student enters the assessment.
      // This avoids the first live camera prediction causing a visible pause.
      const warmupInput = tf.zeros([1, loaded.imageSize, loaded.imageSize, 3]);
      const warmupOutput = model.predict(warmupInput);
      try {
        await (Array.isArray(warmupOutput) ? warmupOutput[0] : warmupOutput).data();
      } finally {
        warmupInput.dispose();
        if (Array.isArray(warmupOutput)) warmupOutput.forEach((tensor) => tensor.dispose());
        else warmupOutput.dispose();
      }

      return loaded;
    } catch {
      throw new Error('Failed to load the AI model files. Please contact the administrator.');
    }
  })();

  modelCache.set(modelUrl, loadPromise);
  try {
    const loaded = await loadPromise;
    modelCache.set(modelUrl, Promise.resolve(loaded));
    return loaded;
  } catch (error) {
    modelCache.delete(modelUrl);
    throw error;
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
