import { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import { Alert, Button, Card, PageHeader } from '../../components/ui';

const MODEL_URL = '/models/test/model.json';
const METADATA_URL = '/models/test/metadata.json';
const INTERVAL_MS = 200;

export default function SkillCamSpike() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const modelRef = useRef(null);
  const labelsRef = useRef([]);
  const sizeRef = useRef(224);
  const timerRef = useRef(null);
  const busyRef = useRef(false);

  const [status, setStatus] = useState('Idle');
  const [error, setError] = useState('');
  const [predictions, setPredictions] = useState([]);
  const [stats, setStats] = useState({ backend: '-', loadMs: 0, inferMs: 0 });

  const loadModel = async () => {
    const start = performance.now();
    const [model, meta] = await Promise.all([
      tf.loadLayersModel(MODEL_URL),
      fetch(METADATA_URL).then((r) => r.json()),
    ]);
    modelRef.current = model;
    labelsRef.current = meta.labels;
    sizeRef.current = meta.imageSize || 224;
    setStats((s) => ({
      ...s,
      backend: tf.getBackend(),
      loadMs: Math.round(performance.now() - start),
    }));
  };

  const predictFrame = async () => {
    const video = videoRef.current;
    if (busyRef.current || !video || video.readyState < 2 || !modelRef.current) return;
    busyRef.current = true;
    const start = performance.now();

    // Center-crop the frame to a square, resize, then normalize to [-1, 1]
    const output = tf.tidy(() => {
      const img = tf.browser.fromPixels(video);
      const [h, w] = img.shape;
      const size = Math.min(h, w);
      const top = Math.floor((h - size) / 2);
      const left = Math.floor((w - size) / 2);
      const cropped = img.slice([top, left, 0], [size, size, 3]);
      const resized = tf.image.resizeBilinear(cropped, [sizeRef.current, sizeRef.current]);
      const input = resized.div(127.5).sub(1).expandDims(0);
      return modelRef.current.predict(input);
    });

    const data = await output.data();
    output.dispose();

    setPredictions(labelsRef.current.map((label, i) => ({ label, confidence: data[i] })));
    setStats((s) => ({ ...s, inferMs: Math.round(performance.now() - start) }));
    busyRef.current = false;
  };

  const stop = () => {
    clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setStatus('Idle');
  };

  const start = async () => {
    setError('');
    try {
      setStatus('Loading model...');
      await tf.ready();
      if (!modelRef.current) await loadModel();

      setStatus('Starting camera...');
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480 },
        audio: false,
      });
      streamRef.current = stream;
      videoRef.current.srcObject = stream;
      await videoRef.current.play();

      setStatus('Running');
      timerRef.current = setInterval(predictFrame, INTERVAL_MS);
    } catch (err) {
      setError(err.message);
      stop();
    }
  };

  // Stop the camera when leaving the page
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => stop(), []);

  return (
    <div style={{ padding: 16 }}>
      <PageHeader
        title="SkillCam Spike (temporary)"
        action={
          status === 'Running'
            ? <Button onClick={stop}>Stop</Button>
            : <Button variant="primary" onClick={start}>Start Camera</Button>
        }
      />
      <Alert>{error}</Alert>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <Card title={`Camera (${status})`}>
          <video ref={videoRef} width="480" height="360" muted playsInline />
        </Card>
        <Card title="Predictions">
          <p className="text-muted">
            Backend: {stats.backend} | Model load: {stats.loadMs} ms | Inference: {stats.inferMs} ms
          </p>
          {predictions.map((p) => (
            <div key={p.label} style={{ marginBottom: 8 }}>
              {p.label}: <strong>{(p.confidence * 100).toFixed(1)}%</strong>
            </div>
          ))}
        </Card>
      </div>
    </div>
  );
}