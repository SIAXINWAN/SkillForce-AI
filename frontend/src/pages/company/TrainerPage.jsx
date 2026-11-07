import { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import client from '../../api/client';
import { Alert, Button, Card, Input, PageHeader, Select } from '../../components/ui';
import { predictFrame, preprocessFrame } from '../../utils/skillcam';

const IMAGE_SIZE = 224;
const MIN_IMAGES = 30;
const CAPTURE_TARGET = 60;
const MAX_CLASSES = 8;
const BASE_MODEL_URL = '/base-models/mobilenet_v1_0.25_224/model.json';
const emptyClass = () => ({ name: '', images: [], embeddings: [] });

function TableLikeMetrics({ history }) {
  return (
    <table className="table">
      <thead>
        <tr><th>Epoch</th><th>Accuracy</th><th>Validation accuracy</th><th>Loss</th><th>Validation loss</th></tr>
      </thead>
      <tbody>
        {history.map((point) => (
          <tr key={point.epoch}>
            <td>{point.epoch}</td>
            <td>{point.accuracy.toFixed(3)}</td>
            <td>{point.validationAccuracy.toFixed(3)}</td>
            <td>{point.loss.toFixed(3)}</td>
            <td>{point.validationLoss.toFixed(3)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

async function exportModel(model, labels, metrics) {
  let saved;
  await model.save(tf.io.withSaveHandler(async (artifacts) => {
    saved = artifacts;
    return { modelArtifactsInfo: { dateSaved: new Date(), modelTopologyType: 'JSON' } };
  }));
  const modelJson = {
    modelTopology: saved.modelTopology,
    weightsManifest: [{ paths: ['weights.bin'], weights: saved.weightSpecs }],
  };
  const metadata = {
    labels,
    imageSize: IMAGE_SIZE,
    trainer: 'skillforce-company',
    tfjsVersion: tf.version.tfjs,
    createdAt: new Date().toISOString(),
    validationAccuracy: metrics.validationAccuracy,
  };
  return {
    model: new File([JSON.stringify(modelJson)], 'model.json', { type: 'application/json' }),
    metadata: new File([JSON.stringify(metadata)], 'metadata.json', { type: 'application/json' }),
    weights: new File([saved.weightData], 'weights.bin', { type: 'application/octet-stream' }),
  };
}

export default function CompanyTrainerPage() {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const backboneRef = useRef(null);
  const baseRef = useRef(null);
  const trainedModelRef = useRef(null);
  const exportedRef = useRef(null);
  const liveModelRef = useRef(null);
  const liveTimerRef = useRef(null);
  const captureTimerRef = useRef(null);
  const captureCountdownRef = useRef(null);
  const captureBusyRef = useRef(false);
  const liveActiveRef = useRef(false);
  const [classes, setClasses] = useState([emptyClass(), emptyClass()]);
  const [phase, setPhase] = useState('loading');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [status, setStatus] = useState('Loading the local base model...');
  const [metrics, setMetrics] = useState({
    validationAccuracy: 0, trainingSeconds: 0, tensorsBefore: 0, tensorsAfter: 0, history: [],
  });
  const [liveTest, setLiveTest] = useState({ active: false, label: '', confidence: 0, frames: 0 });
  const [captureState, setCaptureState] = useState({ active: false, classIndex: null });
  const [captureDelay, setCaptureDelay] = useState(3);
  const [draftVersion, setDraftVersion] = useState(0);
  const [targetLabel, setTargetLabel] = useState('');
  const [saved, setSaved] = useState(false);
  const classesRef = useRef(classes);

  useEffect(() => {
    classesRef.current = classes;
  }, [classes]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await tf.ready();
        const base = await tf.loadLayersModel(BASE_MODEL_URL);
        if (cancelled) {
          base.dispose();
          return;
        }
        const embedding = tf.layers.flatten().apply(base.getLayer('conv_pw_13_relu').output);
        baseRef.current = tf.model({
          inputs: base.inputs,
          outputs: embedding,
        });
        base.trainable = false;
        backboneRef.current = base;
        setPhase('ready');
        setStatus(`Ready (${tf.getBackend()} backend). Add at least two classes to begin.`);
      } catch (err) {
        setError(`The local base model could not be loaded: ${err.message}`);
        setPhase('error');
      }
    })();
    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      classesRef.current.forEach((item) => item.embeddings.forEach((embedding) => embedding.dispose()));
      trainedModelRef.current?.dispose();
      baseRef.current?.dispose();
      backboneRef.current?.dispose();
      liveActiveRef.current = false;
      window.clearTimeout(liveTimerRef.current);
      window.clearInterval(captureTimerRef.current);
      window.clearTimeout(captureCountdownRef.current);
      liveModelRef.current?.dispose();
      exportedRef.current?.model.dispose();
    };
  }, []);

  const updateClassName = (index, name) => {
    setSaved(false);
    if (targetLabel && classes[index]?.name === targetLabel && name.trim() !== targetLabel) {
      setTargetLabel('');
    }
    setClasses((current) => current.map((item, i) => (i === index ? { ...item, name } : item)));
  };

  const addClass = () => {
    if (classes.length < MAX_CLASSES) {
      setClasses((current) => [...current, emptyClass()]);
      setSaved(false);
    }
  };

  const removeClass = (index) => {
    if (classes.length <= 2 || captureState.active) return;
    classes[index].embeddings.forEach((embedding) => embedding.dispose());
    if (targetLabel === classes[index].name.trim()) setTargetLabel('');
    setClasses((current) => current.filter((_, i) => i !== index));
    setSaved(false);
  };

  const startCamera = async () => {
    setError('');
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
      videoRef.current.srcObject = streamRef.current;
      await videoRef.current.play();
      setPhase('capture');
      setStatus('Camera ready. Capture about 60 images for each class.');
    } catch (err) {
      setError(`Camera could not start: ${err.message}`);
    }
  };

  const capture = async (index, silent = false) => {
    if (captureBusyRef.current) return false;
    const item = classesRef.current[index];
    if (!item.name.trim()) {
      if (!silent) setError('Give each class a unique name before capturing.');
      return false;
    }
    if (item.images.length >= CAPTURE_TARGET) {
      if (!silent) setStatus(`${item.name} already has the maximum of ${CAPTURE_TARGET} images.`);
      return false;
    }
    captureBusyRef.current = true;
    if (!silent) setBusy(true);
    setError('');
    try {
      const embedding = tf.tidy(() => {
        const input = preprocessFrame(videoRef.current, IMAGE_SIZE);
        return baseRef.current.predict(input).flatten().clone();
      });
      setClasses((current) => current.map((entry, i) => (
        i === index ? { ...entry, images: [...entry.images, true], embeddings: [...entry.embeddings, embedding] } : entry
      )));
      if (!silent) setStatus(`${item.name}: ${item.images.length + 1} captured.`);
      return true;
    } catch (err) {
      setError(`Image capture failed: ${err.message}`);
      return false;
    } finally {
      captureBusyRef.current = false;
      if (!silent) setBusy(false);
    }
  };

  const stopCapture = () => {
    window.clearInterval(captureTimerRef.current);
    captureTimerRef.current = null;
    window.clearTimeout(captureCountdownRef.current);
    captureCountdownRef.current = null;
    setCaptureState({ active: false, classIndex: null });
    setStatus('Automatic capture stopped.');
  };

  const beginCaptureLoop = async (index) => {
    await capture(index, true);
    captureTimerRef.current = window.setInterval(async () => {
      const current = classesRef.current[index];
      if (!current || current.images.length >= CAPTURE_TARGET) {
        stopCapture();
        return;
      }
      await capture(index, true);
    }, 250);
  };

  const startCapture = async (index) => {
    if (captureState.active || busy) return;
    setError('');
    setCaptureState({ active: true, classIndex: index });
    setStatus(`${classesRef.current[index].name || `Class ${index + 1}`}: automatic capture started.`);
    await beginCaptureLoop(index);
  };

  const startTimedCapture = (index) => {
    if (captureState.active || busy) return;
    if (!classesRef.current[index].name.trim()) {
      setError('Give each class a unique name before capturing.');
      return;
    }
    setError('');
    let remaining = captureDelay;
    setCaptureState({ active: true, classIndex: index, countdown: remaining });
    setStatus(`${classesRef.current[index].name || `Class ${index + 1}`}: starting in ${remaining}...`);
    const tick = () => {
      remaining -= 1;
      if (remaining <= 0) {
        captureCountdownRef.current = null;
        setCaptureState({ active: true, classIndex: index, countdown: 0 });
        setStatus(`${classesRef.current[index].name || `Class ${index + 1}`}: recording.`);
        beginCaptureLoop(index);
        return;
      }
      setCaptureState({ active: true, classIndex: index, countdown: remaining });
      setStatus(`${classesRef.current[index].name || `Class ${index + 1}`}: starting in ${remaining}...`);
      captureCountdownRef.current = window.setTimeout(tick, 1000);
    };
    captureCountdownRef.current = window.setTimeout(tick, 1000);
  };

  const removeLastImage = (index) => {
    setClasses((current) => current.map((item, i) => {
      if (i !== index || item.embeddings.length === 0) return item;
      const embeddings = [...item.embeddings];
      embeddings.pop()?.dispose();
      return { ...item, images: item.images.slice(0, -1), embeddings };
    }));
    setSaved(false);
  };

  const clearClassImages = (index) => {
    if (captureState.classIndex === index) stopCapture();
    setClasses((current) => current.map((item, i) => {
      if (i !== index) return item;
      item.embeddings.forEach((embedding) => embedding.dispose());
      return { ...item, images: [], embeddings: [] };
    }));
    setSaved(false);
  };

  const train = async () => {
    const activeClasses = classes.filter((item) => item.name.trim());
    const labels = activeClasses.map((item) => item.name.trim());
    if (activeClasses.length < 2 || new Set(labels).size !== labels.length) {
      setError('Add at least two classes with unique, non-empty names.');
      return;
    }
    if (!targetLabel || !labels.includes(targetLabel)) {
      setError('Choose a target label before training and exporting the model.');
      return;
    }
    if (activeClasses.some((item) => item.embeddings.length < MIN_IMAGES)) {
      setError(`Capture at least ${MIN_IMAGES} images per class.`);
      return;
    }
    setBusy(true);
    setError('');
    const tensorsBefore = tf.memory().numTensors;
    const started = performance.now();
    let xs;
    let ys;
    let head;
    try {
      const allEmbeddings = activeClasses.flatMap((item) => item.embeddings);
      const allLabels = activeClasses.flatMap((item, index) => item.embeddings.map(() => index));
      const order = allLabels.map((_, index) => index);
      for (let index = order.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [order[index], order[swapIndex]] = [order[swapIndex], order[index]];
      }
      xs = tf.stack(order.map((index) => allEmbeddings[index]));
      ys = tf.oneHot(tf.tensor1d(order.map((index) => allLabels[index]), 'int32'), labels.length);
      head = tf.sequential();
      head.add(tf.layers.dense({ inputShape: [xs.shape[1]], units: 64, activation: 'relu' }));
      head.add(tf.layers.dropout({ rate: 0.2 }));
      head.add(tf.layers.dense({ units: labels.length, activation: 'softmax' }));
      head.compile({ optimizer: tf.train.adam(0.001), loss: 'categoricalCrossentropy', metrics: ['accuracy'] });
      const history = [];
      await head.fit(xs, ys, { epochs: 30, batchSize: 16, validationSplit: 0.2, shuffle: true, callbacks: {
        onEpochEnd: (epoch, logs) => {
          const point = {
            epoch: epoch + 1,
            accuracy: logs.acc || logs.accuracy || 0,
            validationAccuracy: logs.val_acc || logs.val_accuracy || 0,
            loss: logs.loss || 0,
            validationLoss: logs.val_loss || 0,
          };
          history.push(point);
          setStatus(`Epoch ${epoch + 1}/30 — accuracy ${point.accuracy.toFixed(2)}, validation ${point.validationAccuracy.toFixed(2)}`);
        },
      } });
      trainedModelRef.current?.dispose();
      const accuracy = head.history?.history?.val_acc?.at(-1) || head.history?.history?.val_accuracy?.at(-1) || 0;
      const fullModel = tf.model({ inputs: baseRef.current.inputs, outputs: head.apply(baseRef.current.outputs) });
      trainedModelRef.current = fullModel;
      exportedRef.current = await exportModel(fullModel, labels, { validationAccuracy: accuracy });
      setMetrics({
        validationAccuracy: accuracy,
        trainingSeconds: (performance.now() - started) / 1000,
        tensorsBefore,
        tensorsAfter: tf.memory().numTensors,
        history,
      });
      setDraftVersion((version) => version + 1);
      setPhase('tested');
      setStatus('Training finished. Test the exported files before saving.');
    } catch (err) {
      setError(`Training failed: ${err.message}`);
    } finally {
      xs?.dispose();
      ys?.dispose();
      setBusy(false);
    }
  };

  const stopLiveTest = () => {
    liveActiveRef.current = false;
    window.clearTimeout(liveTimerRef.current);
    liveTimerRef.current = null;
    liveModelRef.current?.dispose();
    liveModelRef.current = null;
    setLiveTest((current) => ({ ...current, active: false }));
    setStatus('Live test stopped.');
  };

  const runLiveTest = async (model, frameCount = 0) => {
    if (!liveActiveRef.current || !videoRef.current) return;
    try {
      const probs = await predictFrame({ model, imageSize: IMAGE_SIZE }, videoRef.current);
      const best = Array.from(probs).reduce((winner, value, index) => (value > winner.value ? { value, index } : winner), { value: -1, index: 0 });
      const nextFrame = frameCount + 1;
      setLiveTest({
        active: true,
        label: classes[best.index].name,
        confidence: best.value,
        frames: nextFrame,
      });
      setStatus(`Live testing: ${classes[best.index].name} (${(best.value * 100).toFixed(1)}%).`);
      liveTimerRef.current = window.setTimeout(() => runLiveTest(model, nextFrame), 200);
    } catch (err) {
      if (liveActiveRef.current) {
        setError(`Exported model test failed: ${err.message}`);
        stopLiveTest();
      }
    }
  };

  const testExport = async () => {
    if (!exportedRef.current || liveActiveRef.current) return;
    setBusy(true);
    setError('');
    try {
      liveModelRef.current = await tf.loadLayersModel(
        tf.io.browserFiles([exportedRef.current.model, exportedRef.current.weights])
      );
      liveActiveRef.current = true;
      setLiveTest({ active: true, label: '', confidence: 0, frames: 0 });
      setPhase('tested');
      setStatus('Live test running. Move the object or camera to observe predictions.');
      await runLiveTest(liveModelRef.current);
    } catch (err) {
      liveModelRef.current?.dispose();
      liveModelRef.current = null;
      setError(`Exported model test failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  // ── KEY DIFFERENCE: saves to /company/ai-models (private, owned by this company) ──
  const save = async () => {
    if (!exportedRef.current || liveTest.frames === 0 || !targetLabel) {
      setError('Choose a target label and complete a live test before saving.');
      return;
    }
    const body = new FormData();
    const activeClasses = classes.filter((item) => item.name.trim());
    body.append('name', `Company trainer v${draftVersion + 1}: ${activeClasses.map((item) => item.name.trim()).join(', ')}`);
    body.append(
      'description',
      `Trained in-app by company: ${activeClasses.length} classes, ${activeClasses.reduce((sum, item) => sum + item.images.length, 0)} images, val acc ${(metrics.validationAccuracy * 100).toFixed(0)}%.`
    );
    body.append('target_label', targetLabel);
    body.append('status', 'inactive');
    body.append('model_json', exportedRef.current.model);
    body.append('metadata_json', exportedRef.current.metadata);
    body.append('weights_bin', exportedRef.current.weights);
    setBusy(true);
    setSaved(false);
    try {
      // Posts to the company endpoint → owner_company_id is set server-side, model is private
      await client.post('/company/ai-models', body);
      setStatus('Private AI model saved. It is inactive and visible only to your company.');
      setSaved(true);
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader title="Train AI Model" />
      <Alert>{error}</Alert>
      <Alert type="success">{saved ? 'Private AI model saved successfully. It is inactive and visible only to your company under "My AI Models".' : ''}</Alert>
      <Alert type="info">
        Training images stay in this browser and are never uploaded or stored. The trained model is saved as a
        <strong> private model</strong> — only your company can see and use it. Obtain consent before capturing other people.
      </Alert>
      <Card title="Company AI Model Trainer">
        <p className="text-muted">{status}</p>
        {phase !== 'error' && (
          <div className="trainer-video">
            <video ref={videoRef} muted playsInline />
            {captureState.active && captureState.countdown > 0 && (
              <div className="trainer-countdown" aria-live="assertive">
                {captureState.countdown}
              </div>
            )}
          </div>
        )}
        <div className="trainer-class-grid">
          {classes.map((item, index) => (
            <div className="trainer-class" key={index}>
              <Input label={`Class ${index + 1}`} value={item.name} onChange={(event) => updateClassName(index, event.target.value)} />
              <p className="text-muted">
                {item.images.length}/{CAPTURE_TARGET} images
                {captureState.active && captureState.classIndex === index
                  ? captureState.countdown > 0 ? ` — starts in ${captureState.countdown}` : ' — capturing...'
                  : ''}
              </p>
              <div className="trainer-actions">
                {captureState.active && captureState.classIndex === index ? (
                  <Button
                    onPointerUp={stopCapture}
                    onPointerLeave={stopCapture}
                    onPointerCancel={stopCapture}
                    disabled={busy}
                  >
                    Release to stop
                  </Button>
                ) : (
                  <Button
                    onPointerDown={(event) => {
                      event.preventDefault();
                      startCapture(index);
                    }}
                    onPointerUp={stopCapture}
                    onPointerLeave={stopCapture}
                    onPointerCancel={stopCapture}
                    disabled={busy || captureState.active || phase !== 'capture' || item.images.length >= CAPTURE_TARGET}
                  >
                    Hold to capture
                  </Button>
                )}
                <Button
                  onClick={() => startTimedCapture(index)}
                  disabled={busy || captureState.active || phase !== 'capture' || item.images.length >= CAPTURE_TARGET}
                >
                  Start after countdown
                </Button>
                <Button onClick={() => capture(index)} disabled={busy || captureState.active || phase !== 'capture' || item.images.length >= CAPTURE_TARGET}>
                  Capture one
                </Button>
                <Button onClick={() => removeLastImage(index)} disabled={busy || captureState.active || item.images.length === 0}>
                  Remove last
                </Button>
                <Button onClick={() => clearClassImages(index)} disabled={busy || item.images.length === 0}>
                  Clear
                </Button>
                {classes.length > 2 && (
                  <Button onClick={() => removeClass(index)} disabled={busy || captureState.active}>
                    Remove class
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="trainer-settings">
          <Button onClick={addClass} disabled={busy || captureState.active || classes.length >= MAX_CLASSES}>
            Add class
          </Button>
          <label>
            Countdown seconds
            <input
              type="number"
              min="1"
              max="10"
              value={captureDelay}
              onChange={(event) => setCaptureDelay(Math.min(10, Math.max(1, Number(event.target.value) || 1)))}
              style={{ display: 'block' }}
            />
          </label>
        </div>
        <p className="text-muted">
          Use Hold to capture for manual control, or set a countdown and leave both hands free while recording starts automatically.
        </p>
        <Select
          label="Target label for the assessment"
          value={targetLabel}
          required
          onChange={(event) => {
            setSaved(false);
            setTargetLabel(event.target.value);
          }}
          options={[
            { value: '', label: 'Choose a target label...' },
            ...classes.filter((item) => item.name.trim()).map((item) => ({ value: item.name.trim(), label: item.name.trim() })),
          ]}
        />
        <div className="form-actions" style={{ flexWrap: 'wrap' }}>
          {phase === 'ready' && <Button variant="primary" onClick={startCamera} disabled={busy}>Start camera</Button>}
          {(phase === 'capture' || phase === 'tested') && (
            <Button
              onClick={train}
              disabled={busy || !targetLabel}
              title={!targetLabel ? 'Choose a target label before training and exporting' : 'Train and export the model'}
            >
              {targetLabel ? 'Train and export' : 'Choose target label to train'}
            </Button>
          )}
          {phase === 'tested' && !liveTest.active && <Button onClick={testExport} disabled={busy}>Start live test</Button>}
          {liveTest.active && <Button onClick={stopLiveTest} disabled={busy}>Stop live test</Button>}
          {phase === 'tested' && (
            <Button
              variant="primary"
              onClick={save}
              disabled={busy || saved || liveTest.active || !targetLabel || liveTest.frames === 0}
              title={
                liveTest.active
                  ? 'Stop live test before saving the model'
                  : !targetLabel
                    ? 'Choose a target label before saving'
                    : saved
                      ? 'Model saved'
                      : liveTest.frames === 0
                      ? 'Start the live test before saving'
                      : 'Save model as a private draft for your company'
              }
            >
              {liveTest.active
                ? 'Stop live test before saving'
                : !targetLabel
                  ? 'Choose target label to save'
                  : liveTest.frames === 0
                    ? 'Start live test before saving'
                    : saved
                      ? 'Model saved'
                      : 'Save as private company model'}
            </Button>
          )}
        </div>
        {liveTest.frames > 0 && (
          <p>
            Current prediction: {liveTest.label} ({(liveTest.confidence * 100).toFixed(1)}%).
            {' '}Frames tested: {liveTest.frames}.
          </p>
        )}
        {metrics.trainingSeconds > 0 && (
          <>
            <p className="text-muted">
              Training: {metrics.trainingSeconds.toFixed(1)}s; backend: {tf.getBackend()};
              validation accuracy: {(metrics.validationAccuracy * 100).toFixed(1)}%;
              tensors before/after: {metrics.tensorsBefore}/{metrics.tensorsAfter}.
            </p>
            <details>
              <summary>Training metrics ({metrics.history.length} epochs)</summary>
              <TableLikeMetrics history={metrics.history} />
            </details>
          </>
        )}
      </Card>
    </>
  );
}
