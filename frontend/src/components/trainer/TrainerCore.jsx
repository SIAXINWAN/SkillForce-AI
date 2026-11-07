/**
 * TrainerCore — shared SkillCam-based AI model trainer.
 *
 * Both the SuperAdmin trainer (/admin/ai-models/train) and the Company trainer
 * (/company/ai-models/train) render this component; the only difference is the
 * `saveEndpoint` prop and the page title.
 *
 * Key design decisions vs Teachable Machine:
 *  • No hard cap at 60 images — default target is 120 (adjustable via MAX_IMAGES_PER_CLASS).
 *  • Countdown seconds is shown inline next to the "Start after countdown" button, not in a
 *    separate settings block.
 *  • "Hold to capture" validates that the class has a name *before* starting — shows an error.
 *  • Camera preview is larger (640 × 480 natural, full-width responsive).
 */
import { useEffect, useRef, useState } from 'react';
import * as tf from '@tensorflow/tfjs';
import client from '../../api/client';
import { Alert, Button, Card, Input, PageHeader, Select } from '../ui';
import { predictFrame, preprocessFrame } from '../../utils/skillcam';

// ── constants ────────────────────────────────────────────────────────────────
const IMAGE_SIZE = 224;
const MIN_IMAGES = 30;           // minimum per class before training is allowed
const MAX_IMAGES_PER_CLASS = 120; // no longer limited to Teachable Machine's 60
const MAX_CLASSES = 8;
const BASE_MODEL_URL = '/base-models/mobilenet_v1_0.25_224/model.json';

const emptyClass = () => ({ name: '', images: [], embeddings: [] });

// ── helpers ──────────────────────────────────────────────────────────────────
function TableLikeMetrics({ history }) {
  return (
    <table className="table">
      <thead>
        <tr>
          <th>Epoch</th><th>Accuracy</th><th>Val accuracy</th>
          <th>Loss</th><th>Val loss</th>
        </tr>
      </thead>
      <tbody>
        {history.map((p) => (
          <tr key={p.epoch}>
            <td>{p.epoch}</td>
            <td>{p.accuracy.toFixed(3)}</td>
            <td>{p.validationAccuracy.toFixed(3)}</td>
            <td>{p.loss.toFixed(3)}</td>
            <td>{p.validationLoss.toFixed(3)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

async function buildExportArtifacts(model, labels, metrics, trainerTag) {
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
    trainer: trainerTag,
    tfjsVersion: tf.version.tfjs,
    createdAt: new Date().toISOString(),
    validationAccuracy: metrics.validationAccuracy,
  };

  return {
    model:    new File([JSON.stringify(modelJson)],  'model.json',    { type: 'application/json' }),
    metadata: new File([JSON.stringify(metadata)],   'metadata.json', { type: 'application/json' }),
    weights:  new File([saved.weightData],           'weights.bin',   { type: 'application/octet-stream' }),
  };
}

// ── ClassCard ─────────────────────────────────────────────────────────────────
function ClassCard({
  index, item, total,
  captureState, busy, phase,
  onNameChange, onCapture, onStartCapture, onStartTimedCapture, onStopCapture,
  onRemoveLast, onClear, onRemoveClass,
  countdownDelay, onCountdownDelayChange,
}) {
  const isCapturingThis = captureState.active && captureState.classIndex === index;
  const hasName = item.name.trim().length > 0;
  const isFull = item.images.length >= MAX_IMAGES_PER_CLASS;
  const captureDisabled = busy || captureState.active || phase !== 'capture' || isFull;

  const progress = Math.round((item.images.length / MAX_IMAGES_PER_CLASS) * 100);

  return (
    <div className="trainer-class">
      <Input
        label={`Class ${index + 1}`}
        value={item.name}
        placeholder="e.g. Gloves On"
        onChange={(e) => onNameChange(index, e.target.value)}
      />

      {/* image count + progress bar */}
      <div className="trainer-capture-progress">
        <span className="text-muted">
          {item.images.length} / {MAX_IMAGES_PER_CLASS} images
          {isCapturingThis
            ? captureState.countdown > 0
              ? ` — starts in ${captureState.countdown}s`
              : ' — capturing…'
            : ''}
        </span>
        <div className="trainer-progress-bar">
          <div
            className={`trainer-progress-fill${isFull ? ' full' : ''}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="trainer-actions">
        {/* Hold to capture */}
        {isCapturingThis ? (
          <Button onPointerUp={onStopCapture} onPointerLeave={onStopCapture} onPointerCancel={onStopCapture} disabled={busy}>
            Release to stop
          </Button>
        ) : (
          <Button
            onPointerDown={(e) => { e.preventDefault(); onStartCapture(index); }}
            onPointerUp={onStopCapture}
            onPointerLeave={onStopCapture}
            onPointerCancel={onStopCapture}
            disabled={captureDisabled}
            title={!hasName ? 'Enter a class name first' : isFull ? 'Maximum images reached' : 'Hold to continuously capture frames'}
          >
            Hold to capture
          </Button>
        )}

        {/* Timed capture — countdown inline */}
        <div className="trainer-timed-capture">
          <Button
            onClick={() => onStartTimedCapture(index)}
            disabled={captureDisabled}
            title={!hasName ? 'Enter a class name first' : 'Start capture after a countdown'}
          >
            Capture after
          </Button>
          <input
            type="number"
            min="1"
            max="10"
            value={countdownDelay}
            onChange={(e) => onCountdownDelayChange(Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
            className="trainer-countdown-input"
            title="Countdown seconds"
            aria-label="Countdown seconds"
          />
          <span className="text-muted">s</span>
        </div>

        {/* Capture one */}
        <Button
          onClick={() => onCapture(index)}
          disabled={captureDisabled}
        >
          Capture one
        </Button>

        {/* Remove / clear */}
        <Button onClick={() => onRemoveLast(index)} disabled={busy || captureState.active || item.images.length === 0}>
          Remove last
        </Button>
        <Button onClick={() => onClear(index)} disabled={busy || item.images.length === 0}>
          Clear all
        </Button>
        {total > 2 && (
          <Button onClick={() => onRemoveClass(index)} disabled={busy || captureState.active}>
            Remove class
          </Button>
        )}
      </div>
    </div>
  );
}

// ── TrainerCore ───────────────────────────────────────────────────────────────
/**
 * @param {object} props
 * @param {string} props.saveEndpoint    API endpoint for saving the model (e.g. '/admin/ai-models' or '/company/ai-models')
 * @param {string} props.title           Page title
 * @param {string} props.trainerTag      Embedded in metadata.json (e.g. 'skillforce-admin' | 'skillforce-company')
 * @param {string} props.successMessage  Shown after a successful save
 */
export default function TrainerCore({ saveEndpoint, title, trainerTag, successMessage }) {
  const videoRef        = useRef(null);
  const streamRef       = useRef(null);
  const backboneRef     = useRef(null);
  const baseRef         = useRef(null);
  const trainedModelRef = useRef(null);
  const exportedRef     = useRef(null);
  const liveModelRef    = useRef(null);
  const liveTimerRef    = useRef(null);
  const captureTimerRef = useRef(null);
  const cdownRef        = useRef(null);
  const captureBusyRef  = useRef(false);
  const liveActiveRef   = useRef(false);
  const classesRef      = useRef([]);

  const [classes,       setClasses]       = useState([emptyClass(), emptyClass()]);
  const [phase,         setPhase]         = useState('loading'); // loading|ready|capture|tested|error
  const [busy,          setBusy]          = useState(false);
  const [error,         setError]         = useState('');
  const [status,        setStatus]        = useState('Loading the base model…');
  const [captureState,  setCaptureState]  = useState({ active: false, classIndex: null, countdown: 0 });
  const [countdownDelay, setCountdownDelay] = useState(3);
  const [targetLabel,   setTargetLabel]   = useState('');
  const [draftVersion,  setDraftVersion]  = useState(0);
  const [saved,         setSaved]         = useState(false);
  const [liveTest,      setLiveTest]      = useState({ active: false, label: '', confidence: 0, frames: 0 });
  const [metrics,       setMetrics]       = useState({
    validationAccuracy: 0, trainingSeconds: 0, tensorsBefore: 0, tensorsAfter: 0, history: [],
  });

  // keep classesRef in sync for use inside timer callbacks
  useEffect(() => { classesRef.current = classes; }, [classes]);

  // ── load backbone ────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await tf.ready();
        const base = await tf.loadLayersModel(BASE_MODEL_URL);
        if (cancelled) { base.dispose(); return; }

        const embedding = tf.layers.flatten().apply(base.getLayer('conv_pw_13_relu').output);
        baseRef.current = tf.model({ inputs: base.inputs, outputs: embedding });
        base.trainable  = false;
        backboneRef.current = base;
        setPhase('ready');
        setStatus(`Ready — ${tf.getBackend()} backend. Add at least two classes to begin.`);
      } catch (err) {
        setError(`Base model could not be loaded: ${err.message}`);
        setPhase('error');
      }
    })();

    return () => {
      cancelled = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      classesRef.current.forEach((c) => c.embeddings.forEach((e) => e.dispose()));
      trainedModelRef.current?.dispose();
      baseRef.current?.dispose();
      backboneRef.current?.dispose();
      liveActiveRef.current = false;
      window.clearTimeout(liveTimerRef.current);
      window.clearInterval(captureTimerRef.current);
      window.clearTimeout(cdownRef.current);
      liveModelRef.current?.dispose();
    };
  }, []);

  // ── class management ─────────────────────────────────────────────────────
  const updateClassName = (index, name) => {
    setSaved(false);
    if (targetLabel && classes[index]?.name === targetLabel && name.trim() !== targetLabel) {
      setTargetLabel('');
    }
    setClasses((cur) => cur.map((item, i) => (i === index ? { ...item, name } : item)));
  };

  const addClass = () => {
    if (classes.length < MAX_CLASSES) {
      setClasses((cur) => [...cur, emptyClass()]);
      setSaved(false);
    }
  };

  const removeClass = (index) => {
    if (classes.length <= 2 || captureState.active) return;
    classes[index].embeddings.forEach((e) => e.dispose());
    if (targetLabel === classes[index].name.trim()) setTargetLabel('');
    setClasses((cur) => cur.filter((_, i) => i !== index));
    setSaved(false);
  };

  // ── camera ───────────────────────────────────────────────────────────────
  const startCamera = async () => {
    setError('');
    try {
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 } },
      });
      videoRef.current.srcObject = streamRef.current;
      await videoRef.current.play();
      setPhase('capture');
      setStatus('Camera ready. Capture at least 30 images per class (120 recommended).');
    } catch (err) {
      setError(`Camera could not start: ${err.message}`);
    }
  };

  // ── capture ──────────────────────────────────────────────────────────────
  const capture = async (index, silent = false) => {
    if (captureBusyRef.current) return false;
    const item = classesRef.current[index];

    // ── FIX: validate name even for hold/timed capture ──
    if (!item.name.trim()) {
      if (!silent) setError(`Class ${index + 1} needs a name before you can capture images.`);
      return false;
    }
    if (item.images.length >= MAX_IMAGES_PER_CLASS) {
      if (!silent) setStatus(`${item.name} already has the maximum of ${MAX_IMAGES_PER_CLASS} images.`);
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
      setClasses((cur) => cur.map((entry, i) =>
        i === index
          ? { ...entry, images: [...entry.images, true], embeddings: [...entry.embeddings, embedding] }
          : entry
      ));
      if (!silent) setStatus(`${item.name}: ${item.images.length + 1} captured.`);
      return true;
    } catch (err) {
      setError(`Capture failed: ${err.message}`);
      return false;
    } finally {
      captureBusyRef.current = false;
      if (!silent) setBusy(false);
    }
  };

  const stopCapture = () => {
    window.clearInterval(captureTimerRef.current);
    captureTimerRef.current = null;
    window.clearTimeout(cdownRef.current);
    cdownRef.current = null;
    setCaptureState({ active: false, classIndex: null, countdown: 0 });
    setStatus('Capture stopped.');
  };

  const beginCaptureLoop = async (index) => {
    await capture(index, true);
    captureTimerRef.current = window.setInterval(async () => {
      const cur = classesRef.current[index];
      if (!cur || cur.images.length >= MAX_IMAGES_PER_CLASS) { stopCapture(); return; }
      await capture(index, true);
    }, 250);
  };

  const startCapture = async (index) => {
    if (captureState.active || busy) return;
    // validate name before starting
    if (!classesRef.current[index].name.trim()) {
      setError(`Class ${index + 1} needs a name before you can capture images.`);
      return;
    }
    setError('');
    setCaptureState({ active: true, classIndex: index, countdown: 0 });
    setStatus(`${classesRef.current[index].name}: capturing…`);
    await beginCaptureLoop(index);
  };

  const startTimedCapture = (index) => {
    if (captureState.active || busy) return;
    // validate name before starting
    if (!classesRef.current[index].name.trim()) {
      setError(`Class ${index + 1} needs a name before you can capture images.`);
      return;
    }
    setError('');
    let remaining = countdownDelay;
    setCaptureState({ active: true, classIndex: index, countdown: remaining });
    setStatus(`${classesRef.current[index].name}: starting in ${remaining}s…`);

    const tick = () => {
      remaining -= 1;
      if (remaining <= 0) {
        cdownRef.current = null;
        setCaptureState({ active: true, classIndex: index, countdown: 0 });
        setStatus(`${classesRef.current[index].name}: recording.`);
        beginCaptureLoop(index);
        return;
      }
      setCaptureState({ active: true, classIndex: index, countdown: remaining });
      setStatus(`${classesRef.current[index].name}: starting in ${remaining}s…`);
      cdownRef.current = window.setTimeout(tick, 1000);
    };
    cdownRef.current = window.setTimeout(tick, 1000);
  };

  const removeLastImage = (index) => {
    setClasses((cur) => cur.map((item, i) => {
      if (i !== index || item.embeddings.length === 0) return item;
      const embeddings = [...item.embeddings];
      embeddings.pop()?.dispose();
      return { ...item, images: item.images.slice(0, -1), embeddings };
    }));
    setSaved(false);
  };

  const clearClassImages = (index) => {
    if (captureState.classIndex === index) stopCapture();
    setClasses((cur) => cur.map((item, i) => {
      if (i !== index) return item;
      item.embeddings.forEach((e) => e.dispose());
      return { ...item, images: [], embeddings: [] };
    }));
    setSaved(false);
  };

  // ── training ─────────────────────────────────────────────────────────────
  const train = async () => {
    const activeClasses = classes.filter((c) => c.name.trim());
    const labels = activeClasses.map((c) => c.name.trim());

    if (activeClasses.length < 2 || new Set(labels).size !== labels.length) {
      setError('Add at least two classes with unique, non-empty names.');
      return;
    }
    if (!targetLabel || !labels.includes(targetLabel)) {
      setError('Choose a target label before training.');
      return;
    }
    if (activeClasses.some((c) => c.embeddings.length < MIN_IMAGES)) {
      setError(`Each class needs at least ${MIN_IMAGES} images. Capture more and try again.`);
      return;
    }

    setBusy(true);
    setError('');
    const tensorsBefore = tf.memory().numTensors;
    const started = performance.now();
    let xs, ys;

    try {
      const allEmbeddings = activeClasses.flatMap((c) => c.embeddings);
      const allLabels     = activeClasses.flatMap((c, i) => c.embeddings.map(() => i));
      const order = allLabels.map((_, i) => i);
      for (let i = order.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [order[i], order[j]] = [order[j], order[i]];
      }

      xs = tf.stack(order.map((i) => allEmbeddings[i]));
      ys = tf.oneHot(tf.tensor1d(order.map((i) => allLabels[i]), 'int32'), labels.length);

      const head = tf.sequential();
      head.add(tf.layers.dense({ inputShape: [xs.shape[1]], units: 128, activation: 'relu' }));
      head.add(tf.layers.dropout({ rate: 0.25 }));
      head.add(tf.layers.dense({ units: 64, activation: 'relu' }));
      head.add(tf.layers.dropout({ rate: 0.1 }));
      head.add(tf.layers.dense({ units: labels.length, activation: 'softmax' }));
      head.compile({ optimizer: tf.train.adam(0.0005), loss: 'categoricalCrossentropy', metrics: ['accuracy'] });

      const history = [];
      await head.fit(xs, ys, {
        epochs: 50,
        batchSize: 32,
        validationSplit: 0.2,
        shuffle: true,
        callbacks: {
          onEpochEnd: (epoch, logs) => {
            const p = {
              epoch: epoch + 1,
              accuracy:           logs.acc || logs.accuracy || 0,
              validationAccuracy: logs.val_acc || logs.val_accuracy || 0,
              loss:               logs.loss || 0,
              validationLoss:     logs.val_loss || 0,
            };
            history.push(p);
            setStatus(`Epoch ${epoch + 1}/50 — acc ${p.accuracy.toFixed(2)}, val_acc ${p.validationAccuracy.toFixed(2)}`);
          },
        },
      });

      trainedModelRef.current?.dispose();
      const accuracy = head.history?.history?.val_acc?.at(-1) || head.history?.history?.val_accuracy?.at(-1) || 0;
      const fullModel = tf.model({ inputs: baseRef.current.inputs, outputs: head.apply(baseRef.current.outputs) });
      trainedModelRef.current = fullModel;
      exportedRef.current = await buildExportArtifacts(fullModel, labels, { validationAccuracy: accuracy }, trainerTag);

      setMetrics({
        validationAccuracy: accuracy,
        trainingSeconds: (performance.now() - started) / 1000,
        tensorsBefore,
        tensorsAfter: tf.memory().numTensors,
        history,
      });
      setDraftVersion((v) => v + 1);
      setPhase('tested');
      setStatus('Training complete. Run a live test, then save when satisfied.');
    } catch (err) {
      setError(`Training failed: ${err.message}`);
    } finally {
      xs?.dispose();
      ys?.dispose();
      setBusy(false);
    }
  };

  // ── live test ─────────────────────────────────────────────────────────────
  const stopLiveTest = () => {
    liveActiveRef.current = false;
    window.clearTimeout(liveTimerRef.current);
    liveTimerRef.current = null;
    liveModelRef.current?.dispose();
    liveModelRef.current = null;
    setLiveTest((cur) => ({ ...cur, active: false }));
    setStatus('Live test stopped.');
  };

  const runLiveTestLoop = async (model, frameCount = 0) => {
    if (!liveActiveRef.current || !videoRef.current) return;
    try {
      const probs = await predictFrame({ model, imageSize: IMAGE_SIZE }, videoRef.current);
      const best  = Array.from(probs).reduce(
        (w, v, i) => (v > w.value ? { value: v, index: i } : w),
        { value: -1, index: 0 }
      );
      const nextFrame = frameCount + 1;
      setLiveTest({ active: true, label: classes[best.index]?.name ?? '?', confidence: best.value, frames: nextFrame });
      setStatus(`Live: ${classes[best.index]?.name} (${(best.value * 100).toFixed(1)}%)`);
      liveTimerRef.current = window.setTimeout(() => runLiveTestLoop(model, nextFrame), 200);
    } catch (err) {
      if (liveActiveRef.current) { setError(`Live test failed: ${err.message}`); stopLiveTest(); }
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
      setStatus('Live test running…');
      await runLiveTestLoop(liveModelRef.current);
    } catch (err) {
      liveModelRef.current?.dispose();
      liveModelRef.current = null;
      setError(`Live test failed: ${err.message}`);
    } finally {
      setBusy(false);
    }
  };

  // ── save ──────────────────────────────────────────────────────────────────
  const save = async () => {
    if (!exportedRef.current || liveTest.frames === 0 || !targetLabel) {
      setError('Complete a live test and choose a target label before saving.');
      return;
    }
    const activeClasses = classes.filter((c) => c.name.trim());
    const totalImages   = activeClasses.reduce((s, c) => s + c.images.length, 0);

    const body = new FormData();
    body.append('name',         `Trainer v${draftVersion + 1}: ${activeClasses.map((c) => c.name.trim()).join(', ')}`);
    body.append('description',  `Trained in-browser: ${activeClasses.length} classes, ${totalImages} images, val_acc ${(metrics.validationAccuracy * 100).toFixed(0)}%.`);
    body.append('target_label', targetLabel);
    body.append('status',       'inactive');
    body.append('model_json',   exportedRef.current.model);
    body.append('metadata_json', exportedRef.current.metadata);
    body.append('weights_bin',  exportedRef.current.weights);

    setBusy(true);
    setSaved(false);
    try {
      await client.post(saveEndpoint, body);
      setSaved(true);
      setStatus(successMessage);
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setBusy(false);
    }
  };

  // ── derived state ─────────────────────────────────────────────────────────
  const activeLabels = classes.filter((c) => c.name.trim()).map((c) => c.name.trim());
  const canTrain     = phase === 'capture' || phase === 'tested';

  const saveDisabled  = busy || saved || liveTest.active || !targetLabel || liveTest.frames === 0;
  const saveTitle = liveTest.active        ? 'Stop live test before saving'
    : !targetLabel                         ? 'Choose a target label first'
    : liveTest.frames === 0                ? 'Run a live test before saving'
    : saved                                ? 'Already saved'
    : '';

  const saveBtnLabel = liveTest.active      ? 'Stop live test first'
    : !targetLabel                          ? 'Choose target label to save'
    : liveTest.frames === 0                 ? 'Run live test first'
    : saved                                 ? 'Saved ✓'
    : 'Save model';

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <>
      <PageHeader title={title} />

      <Alert>{error}</Alert>
      <Alert type="success">
        {saved ? successMessage : ''}
      </Alert>
      <Alert type="info">
        Training images stay in this browser and are never uploaded. Only the trained model weights are saved.
        Obtain consent before capturing other people on camera.
      </Alert>

      <Card>
        {/* ── status bar ── */}
        <p className="trainer-status">{status}</p>

        {/* ── camera ── */}
        {phase !== 'error' && (
          <div className="trainer-camera-wrap">
            <video ref={videoRef} muted playsInline className="trainer-camera-video" />
            {captureState.active && captureState.countdown > 0 && (
              <div className="trainer-camera-overlay">
                {captureState.countdown}
              </div>
            )}
            {phase === 'loading' && (
              <div className="trainer-camera-overlay small">Loading base model…</div>
            )}
          </div>
        )}

        {/* ── target label (before class grid so it's visible early) ── */}
        <div className="trainer-target-row">
          <Select
            label="Target label"
            value={targetLabel}
            required
            onChange={(e) => { setSaved(false); setTargetLabel(e.target.value); }}
            options={[
              { value: '', label: 'Which class is the "correct" skill to detect?' },
              ...activeLabels.map((l) => ({ value: l, label: l })),
            ]}
          />
          <p className="text-muted" style={{ marginTop: 4 }}>
            The SkillCam assessment measures the confidence of <strong>this label</strong> in every webcam frame.
            All other classes help the model distinguish "correct" from "incorrect" posture or action.
          </p>
        </div>

        {/* ── class grid ── */}
        <div className="trainer-class-grid">
          {classes.map((item, index) => (
            <ClassCard
              key={index}
              index={index}
              item={item}
              total={classes.length}
              captureState={captureState}
              busy={busy}
              phase={phase}
              onNameChange={updateClassName}
              onCapture={capture}
              onStartCapture={startCapture}
              onStartTimedCapture={startTimedCapture}
              onStopCapture={stopCapture}
              onRemoveLast={removeLastImage}
              onClear={clearClassImages}
              onRemoveClass={removeClass}
              countdownDelay={countdownDelay}
              onCountdownDelayChange={setCountdownDelay}
            />
          ))}
        </div>

        {/* ── add class ── */}
        {classes.length < MAX_CLASSES && (
          <Button onClick={addClass} disabled={busy || captureState.active}>
            + Add class
          </Button>
        )}

        {/* ── action bar ── */}
        <div className="trainer-action-bar">
          {phase === 'ready' && (
            <Button variant="primary" onClick={startCamera} disabled={busy}>
              Start camera
            </Button>
          )}

          {canTrain && (
            <Button
              onClick={train}
              disabled={busy || !targetLabel}
              title={!targetLabel ? 'Choose a target label first' : ''}
            >
              {busy ? 'Training…' : 'Train & export'}
            </Button>
          )}

          {phase === 'tested' && !liveTest.active && (
            <Button onClick={testExport} disabled={busy}>Start live test</Button>
          )}
          {liveTest.active && (
            <Button onClick={stopLiveTest} disabled={busy}>Stop live test</Button>
          )}

          {phase === 'tested' && (
            <Button variant="primary" onClick={save} disabled={saveDisabled} title={saveTitle}>
              {saveBtnLabel}
            </Button>
          )}
        </div>

        {/* ── live test result ── */}
        {liveTest.frames > 0 && (
          <p className="trainer-live-result">
            Prediction: <strong>{liveTest.label}</strong> ({(liveTest.confidence * 100).toFixed(1)}%) —
            {' '}{liveTest.frames} frames tested
          </p>
        )}

        {/* ── training metrics ── */}
        {metrics.trainingSeconds > 0 && (
          <div className="trainer-metrics">
            <p className="text-muted">
              Training: {metrics.trainingSeconds.toFixed(1)}s · backend: {tf.getBackend()} ·
              val accuracy: <strong>{(metrics.validationAccuracy * 100).toFixed(1)}%</strong> ·
              tensors: {metrics.tensorsBefore} → {metrics.tensorsAfter}
            </p>
            <details>
              <summary>Epoch-by-epoch metrics ({metrics.history.length} epochs)</summary>
              <TableLikeMetrics history={metrics.history} />
            </details>
          </div>
        )}
      </Card>
    </>
  );
}
