/**
 * TrainerCore — shared SkillCam-based AI model trainer.
 *
 * Both the SuperAdmin trainer (/admin/ai-models/train) and the Company trainer
 * (/company/ai-models/train) render this component; the only difference is the
 * `saveEndpoint` prop and the page title.
 */
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as tf from '@tensorflow/tfjs';
import client from '../../api/client';
import { Alert, Button, Card, Input, Modal, PageHeader, Select } from '../ui';
import { predictFrame, preprocessFrame } from '../../utils/skillcam';

// ── constants ────────────────────────────────────────────────────────────────
const IMAGE_SIZE = 224;
const MIN_IMAGES = 30;           // minimum per class before training is allowed
const MAX_IMAGES_PER_CLASS = 120;
const MAX_CLASSES = 8;
const TOTAL_EPOCHS = 50;
const BASE_MODEL_URL = '/base-models/mobilenet_v1_0.25_224/model.json';

const emptyClass = () => ({ name: '', images: [], embeddings: [], embeddingArrays: [], countdownDelay: 3 });

// Persist trainer drafts across sidebar/tab switches without WebGL tensor leaks
const trainerDraftStore = {};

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
  onNameChange, onStartCapture, onStartTimedCapture, onStopCapture,
  onRemoveLast, onClear, onRemoveClass,
  countdownDelay, onCountdownDelayChange,
  classError,
  isLocked,
}) {
  const isCapturingThis = captureState.active && captureState.classIndex === index;
  const isHoldCapturingThis = isCapturingThis && captureState.mode === 'hold';
  const isTimedCapturingThis = isCapturingThis && captureState.mode === 'timed';
  const hasName = item.name.trim().length > 0;
  const isFull = item.images.length >= MAX_IMAGES_PER_CLASS;
  const cameraActive = phase === 'capture' || phase === 'tested';
  // Do NOT disable the button if this specific class is currently being held to capture
  const captureDisabled = isLocked || (captureState.active && !isHoldCapturingThis) || isFull;

  const progress = Math.round((item.images.length / MAX_IMAGES_PER_CLASS) * 100);

  const getCaptureTitle = () => {
    if (isLocked) return 'Click "Edit classes" on the right to make changes';
    if (!cameraActive) return 'Please start camera first';
    if (!hasName) return 'Enter a class name first';
    if (isFull) return 'Maximum images reached';
    return 'Click to capture 1 frame, or hold to capture continuously';
  };

  const handlePointerDown = (e) => {
    if (isLocked || isFull) return;
    if (!cameraActive || !hasName) {
      onStartCapture(index);
      return;
    }
    try {
      e.target.setPointerCapture(e.pointerId);
    } catch {}
    onStartCapture(index);
  };

  const handlePointerUp = (e) => {
    try {
      e.target.releasePointerCapture(e.pointerId);
    } catch {}
    onStopCapture();
  };

  return (
    <div className="trainer-class" style={{
      background: isLocked ? '#f8fafc' : '#ffffff',
      opacity: isLocked ? 0.85 : 1,
      border: classError ? '1px solid var(--color-danger)' : '1px solid var(--color-border)',
      borderRadius: 'var(--radius)',
      padding: 'var(--space-3)',
      display: 'flex',
      flexDirection: 'column',
      gap: 'var(--space-2)'
    }}>
      <Input
        label={`Class ${index + 1}`}
        value={item.name}
        placeholder="e.g. Correct Posture"
        error={classError}
        disabled={isLocked}
        onChange={(e) => onNameChange(index, e.target.value)}
      />

      {/* image count + progress bar */}
      <div className="trainer-capture-progress">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12px', whiteSpace: 'nowrap', gap: 6 }}>
          <span className="text-muted" style={{ whiteSpace: 'nowrap' }}>
            {item.images.length} / {MAX_IMAGES_PER_CLASS} images
            {isCapturingThis && captureState.countdown > 0 && ` (${captureState.countdown}s)`}
          </span>
          <span style={{ fontWeight: 600, whiteSpace: 'nowrap', color: item.images.length >= MIN_IMAGES ? 'var(--color-success)' : 'var(--color-warning)' }}>
            {item.images.length < MIN_IMAGES ? `Min ${MIN_IMAGES} needed` : 'Ready ✓'}
          </span>
        </div>
        <div className="trainer-progress-bar">
          <div
            className={`trainer-progress-fill${isFull ? ' full' : ''}`}
            style={{ width: `${progress}%` }}
          />
        </div>
      </div>

      <div className="trainer-actions">
        {/* Button 1: Hold / Click to capture (always in position 1) */}
        <Button
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onLostPointerCapture={handlePointerUp}
          disabled={captureDisabled || isTimedCapturingThis}
          title={isTimedCapturingThis ? 'Timed capture in progress' : getCaptureTitle()}
          variant={isHoldCapturingThis ? 'primary' : 'default'}
          style={isHoldCapturingThis ? { transform: 'scale(0.97)', background: '#2563eb', color: '#ffffff' } : {}}
        >
          {isHoldCapturingThis ? '🔴 Capturing (release to stop)' : 'Hold / Click to capture'}
        </Button>

        {/* Button 2: Capture after timer OR Stop button when running timed capture */}
        {isTimedCapturingThis ? (
          <Button
            variant="danger"
            onClick={onStopCapture}
            disabled={busy}
            title="Click to stop automatic capture"
          >
            ⏹ Click to stop
          </Button>
        ) : (
          <div className="trainer-timed-capture">
            <Button
              onClick={() => onStartTimedCapture(index)}
              disabled={captureDisabled}
              title={getCaptureTitle() || 'Start automatic capture after countdown'}
            >
              Capture after
            </Button>
            <input
              type="number"
              min="1"
              max="10"
              value={countdownDelay ?? 3}
              onChange={(e) => onCountdownDelayChange(index, Math.min(10, Math.max(1, Number(e.target.value) || 1)))}
              className="trainer-countdown-input"
              title="Countdown seconds"
              aria-label="Countdown seconds"
            />
            <span className="text-muted" style={{ fontSize: '12px' }}>s</span>
          </div>
        )}

        {/* Remove / clear */}
        <Button onClick={() => onRemoveLast(index)} disabled={isLocked || busy || captureState.active || item.images.length === 0} title="Undo last captured frame">
          Undo 1
        </Button>
        <Button onClick={() => onClear(index)} disabled={isLocked || busy || item.images.length === 0}>
          Clear
        </Button>
        {total > 2 && (
          <Button onClick={() => onRemoveClass(index)} disabled={isLocked || busy || captureState.active}>
            Delete
          </Button>
        )}
      </div>

      {/* Inline error specifically directly under buttons */}
      {classError && (
        <div className="trainer-class-error">
          ⚠ {classError}
        </div>
      )}
    </div>
  );
}

// ── TrainerCore ───────────────────────────────────────────────────────────────
export default function TrainerCore({ saveEndpoint, title, trainerTag, successMessage }) {
  const navigate        = useNavigate();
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
  const trainedLabelsRef = useRef([]);
  const unmountedRef    = useRef(false);

  const savedDraft = trainerDraftStore[saveEndpoint] || null;
  if (savedDraft?.exportedArtifacts && !exportedRef.current) {
    exportedRef.current = savedDraft.exportedArtifacts;
  }
  if (savedDraft?.trainedLabels?.length && trainedLabelsRef.current.length === 0) {
    trainedLabelsRef.current = savedDraft.trainedLabels;
  }

  const [classes,       setClasses]       = useState(() =>
    savedDraft?.classes?.length
      ? savedDraft.classes.map((c) => ({ ...c, embeddings: [], embeddingArrays: c.embeddingArrays || [] }))
      : [emptyClass(), emptyClass()]
  );
  const [phase,         setPhase]         = useState('loading'); // loading|ready|capture|tested|error
  const [videoDevices,  setVideoDevices]  = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [isTrained,     setIsTrained]     = useState(() => Boolean(savedDraft?.isTrained && savedDraft?.exportedArtifacts));
  const [busy,          setBusy]          = useState(false);
  const [error,         setError]         = useState('');
  const [classErrors,   setClassErrors]   = useState({}); // index -> error message
  const [status,        setStatus]        = useState('Loading base model…');
  const [captureState,  setCaptureState]  = useState({ active: false, classIndex: null, countdown: 0 });
  const [showGuideModal, setShowGuideModal] = useState(false);
  const [modelType,     setModelType]     = useState(() => savedDraft?.modelType || 'single_action'); // 'single_action' | 'sop_sequence'
  const [targetLabel,   setTargetLabel]   = useState(() => savedDraft?.targetLabel || '');
  const [customModelName, setCustomModelName] = useState(() => savedDraft?.customModelName || '');
  const [saved,         setSaved]         = useState(false);
  const [savedModel,    setSavedModel]    = useState(null);
  const [liveTest,      setLiveTest]      = useState({ active: false, label: '', confidence: 0, frames: 0 });
  
  // Training & Saving progress state
  const [trainingProgress, setTrainingProgress] = useState({ active: false, epoch: 0, total: TOTAL_EPOCHS, acc: 0, valAcc: 0, text: '' });
  const [savingProgress, setSavingProgress] = useState({ active: false, progress: 0, text: '' });
  const [metrics,       setMetrics]       = useState(() =>
    savedDraft?.metrics || {
      validationAccuracy: 0, trainingSeconds: 0, tensorsBefore: 0, tensorsAfter: 0, history: [],
    }
  );

  useEffect(() => { classesRef.current = classes; }, [classes]);

  useEffect(() => {
    if (saved) {
      delete trainerDraftStore[saveEndpoint];
      return;
    }
    trainerDraftStore[saveEndpoint] = {
      classes: classes.map((c) => ({
        name: c.name,
        images: c.images,
        embeddingArrays: c.embeddingArrays || [],
        countdownDelay: c.countdownDelay,
      })),
      modelType,
      targetLabel,
      customModelName,
      isTrained,
      metrics,
      exportedArtifacts: exportedRef.current,
      trainedLabels: trainedLabelsRef.current,
    };
  }, [classes, modelType, targetLabel, customModelName, isTrained, metrics, saved, saveEndpoint]);

  const ensureBaseModel = async () => {
    if (baseRef.current && !baseRef.current.isDisposed) return baseRef.current;
    await tf.ready();
    const base = await tf.loadLayersModel(BASE_MODEL_URL);
    const embedding = tf.layers.flatten().apply(base.getLayer('conv_pw_13_relu').output);
    const model = tf.model({ inputs: base.inputs, outputs: embedding });
    model.trainable = false;
    baseRef.current = model;
    backboneRef.current = base;
    return model;
  };

  // ── load backbone ────────────────────────────────────────────────────────
  useEffect(() => {
    unmountedRef.current = false;
    let cancelled = false;

    (async () => {
      try {
        await ensureBaseModel();
        if (cancelled || unmountedRef.current) return;
        setPhase('ready');
        setStatus(`Base model ready (${tf.getBackend()} backend). Click "Start camera" above.`);
      } catch (err) {
        if (cancelled || unmountedRef.current) return;
        setError(`Base model could not be loaded: ${err.message}`);
        setPhase('error');
      }
    })();

    return () => {
      cancelled = true;
      unmountedRef.current = true;

      // 1. Release camera hardware & video stream
      if (videoRef.current) {
        try {
          videoRef.current.pause();
          videoRef.current.srcObject = null;
        } catch {}
      }
      if (streamRef.current) {
        try {
          streamRef.current.getTracks().forEach((t) => t.stop());
        } catch {}
        streamRef.current = null;
      }

      // 2. Clear all active timers
      liveActiveRef.current = false;
      captureBusyRef.current = false;
      if (liveTimerRef.current) {
        window.clearTimeout(liveTimerRef.current);
        liveTimerRef.current = null;
      }
      if (captureTimerRef.current) {
        window.clearInterval(captureTimerRef.current);
        captureTimerRef.current = null;
      }
      if (cdownRef.current) {
        window.clearTimeout(cdownRef.current);
        cdownRef.current = null;
      }

      // 3. Dispose models safely
      // Note: Only dispose liveModelRef (independent standalone model). Do NOT double-dispose
      // trainedModelRef / baseRef / backboneRef because they share layer references and will throw.
      try {
        if (liveModelRef.current && !liveModelRef.current.isDisposed) {
          liveModelRef.current.dispose();
        }
      } catch {}
      liveModelRef.current = null;
      trainedModelRef.current = null;
      baseRef.current = null;
      backboneRef.current = null;

      // 4. Dispose embeddings safely
      try {
        classesRef.current?.forEach((c) => {
          c.embeddings?.forEach((e) => {
            try {
              if (e && !e.isDisposed) e.dispose();
            } catch {}
          });
        });
      } catch {}
    };
  }, []);

  // Unlock model to edit classes (requires re-training)
  const unlockAndEdit = () => {
    if (liveActiveRef.current) stopLiveTest();
    try {
      if (liveModelRef.current && !liveModelRef.current.isDisposed) {
        liveModelRef.current.dispose();
      }
    } catch {}
    liveModelRef.current = null;
    // Note: Do NOT dispose trainedModelRef.current as fullModel shares layers with baseRef.current
    trainedModelRef.current = null;
    exportedRef.current = null;

    setIsTrained(false);
    setPhase('capture');
    setSaved(false);
    setLiveTest({ active: false, label: '', confidence: 0, frames: 0 });
    setStatus('Classes and samples unlocked for editing. Remember to Train & export when finished.');
  };

  // ── class management ─────────────────────────────────────────────────────
  const updateClassName = (index, name) => {
    setSaved(false);
    setError('');
    setClassErrors((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
    if (targetLabel && classes[index]?.name === targetLabel && name.trim() !== targetLabel) {
      setTargetLabel('');
    }
    setClasses((cur) => cur.map((item, i) => (i === index ? { ...item, name } : item)));
  };

  const updateCountdownDelay = (index, countdownDelay) => {
    setClasses((cur) => cur.map((item, i) => (i === index ? { ...item, countdownDelay } : item)));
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
    setClassErrors((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });
    setSaved(false);
  };

  // ── camera: enumerate, start & stop ───────────────────────────────────────
  const refreshVideoDevices = async () => {
    if (!navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      setVideoDevices(cams);
      if (cams.length > 0) {
        setSelectedDeviceId((prev) => (prev && cams.some((c) => c.deviceId === prev) ? prev : cams[0].deviceId));
      }
    } catch {
      // Ignore enumerateDevices failures on restricted contexts
    }
  };

  useEffect(() => {
    refreshVideoDevices();
  }, []);

  const startCamera = async (deviceIdOverride = null) => {
    setError('');
    try {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      const targetDeviceId = typeof deviceIdOverride === 'string' ? deviceIdOverride : selectedDeviceId;
      streamRef.current = await navigator.mediaDevices.getUserMedia({
        video: targetDeviceId
          ? { deviceId: { exact: targetDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
          : { width: { ideal: 640 }, height: { ideal: 480 } },
      });
      videoRef.current.srcObject = streamRef.current;
      try {
        await videoRef.current.play();
      } catch (playErr) {
        if (playErr.name !== 'AbortError') {
          throw playErr;
        }
      }
      await refreshVideoDevices();
      setPhase('capture');
      setStatus('Camera active. Capture training samples below.');
    } catch (err) {
      setError(`Camera could not start: ${err.message}`);
    }
  };

  const handleCameraSwitch = async (nextDeviceId) => {
    setSelectedDeviceId(nextDeviceId);
    if (streamRef.current) {
      await startCamera(nextDeviceId);
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (captureState.active) {
      stopCapture();
    }
    if (liveActiveRef.current) {
      stopLiveTest();
    }
    setPhase('ready');
    setStatus('Camera stopped.');
  };

  // ── capture ──────────────────────────────────────────────────────────────
  const capture = async (index, silent = false) => {
    if (captureBusyRef.current) return false;
    const item = classesRef.current[index];

    if (phase !== 'capture' && phase !== 'tested') {
      const msg = 'Please click "Start camera" first before capturing images.';
      if (!silent) {
        setError(msg);
        setClassErrors((prev) => ({ ...prev, [index]: msg }));
      }
      return false;
    }

    if (!item.name.trim()) {
      const msg = `Class ${index + 1} needs a name before you can capture images.`;
      if (!silent) {
        setError(msg);
        setClassErrors((prev) => ({ ...prev, [index]: msg }));
      }
      return false;
    }
    if (item.images.length >= MAX_IMAGES_PER_CLASS) {
      if (!silent) setStatus(`${item.name} already reached the maximum of ${MAX_IMAGES_PER_CLASS} images.`);
      return false;
    }

    captureBusyRef.current = true;
    if (!silent) setBusy(true);
    setError('');
    setClassErrors((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });

    try {
      const embedding = tf.tidy(() => {
        const input = preprocessFrame(videoRef.current, IMAGE_SIZE);
        return baseRef.current.predict(input).flatten().clone();
      });
      const rawEmbedding = new Float32Array(await embedding.data());
      setClasses((cur) => cur.map((entry, i) =>
        i === index
          ? {
              ...entry,
              images: [...entry.images, true],
              embeddings: [...entry.embeddings, embedding],
              embeddingArrays: [...(entry.embeddingArrays || []), rawEmbedding],
            }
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
    setCaptureState({ active: false, classIndex: null, countdown: 0, mode: null });
    setStatus('Capture stopped.');
  };

  const beginCaptureLoop = async (index) => {
    // 1st frame captured immediately on press
    await capture(index, false);
    // Follow-up frames continuously if held down
    captureTimerRef.current = window.setInterval(async () => {
      const cur = classesRef.current[index];
      if (!cur || cur.images.length >= MAX_IMAGES_PER_CLASS) { stopCapture(); return; }
      await capture(index, true);
    }, 250);
  };

  const startCapture = async (index) => {
    if (captureState.active || busy) return;
    if (phase !== 'capture' && phase !== 'tested') {
      const msg = 'Please click "Start camera" first before capturing images.';
      setError(msg);
      setClassErrors((prev) => ({ ...prev, [index]: msg }));
      return;
    }
    if (!classesRef.current[index].name.trim()) {
      const msg = `Class ${index + 1} needs a name before you can capture images.`;
      setError(msg);
      setClassErrors((prev) => ({ ...prev, [index]: msg }));
      return;
    }
    setError('');
    setClassErrors((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });

    setCaptureState({ active: true, classIndex: index, countdown: 0, mode: 'hold' });
    setStatus(`${classesRef.current[index].name}: capturing…`);
    await beginCaptureLoop(index);
  };

  const startTimedCapture = (index) => {
    if (captureState.active || busy) return;
    if (phase !== 'capture' && phase !== 'tested') {
      const msg = 'Please click "Start camera" first before capturing images.';
      setError(msg);
      setClassErrors((prev) => ({ ...prev, [index]: msg }));
      return;
    }
    if (!classesRef.current[index].name.trim()) {
      const msg = `Class ${index + 1} needs a name before you can capture images.`;
      setError(msg);
      setClassErrors((prev) => ({ ...prev, [index]: msg }));
      return;
    }
    setError('');
    setClassErrors((prev) => {
      const next = { ...prev };
      delete next[index];
      return next;
    });

    let remaining = classesRef.current[index]?.countdownDelay ?? 3;
    setCaptureState({ active: true, classIndex: index, countdown: remaining, mode: 'timed' });
    setStatus(`${classesRef.current[index].name}: starting in ${remaining}s…`);

    const tick = () => {
      remaining -= 1;
      if (remaining <= 0) {
        cdownRef.current = null;
        setCaptureState({ active: true, classIndex: index, countdown: 0, mode: 'timed' });
        setStatus(`${classesRef.current[index].name}: recording.`);
        beginCaptureLoop(index);
        return;
      }
      setCaptureState({ active: true, classIndex: index, countdown: remaining, mode: 'timed' });
      setStatus(`${classesRef.current[index].name}: starting in ${remaining}s…`);
      cdownRef.current = window.setTimeout(tick, 1000);
    };
    cdownRef.current = window.setTimeout(tick, 1000);
  };

  const removeLastImage = (index) => {
    setClasses((cur) => cur.map((item, i) => {
      if (i !== index || item.images.length === 0) return item;
      const embeddings = [...item.embeddings];
      if (embeddings.length >= item.images.length) {
        embeddings.pop()?.dispose();
      }
      return {
        ...item,
        images: item.images.slice(0, -1),
        embeddings,
        embeddingArrays: (item.embeddingArrays || []).slice(0, -1),
      };
    }));
    setSaved(false);
  };

  const clearClassImages = (index) => {
    if (captureState.classIndex === index) stopCapture();
    setClasses((cur) => cur.map((item, i) => {
      if (i !== index) return item;
      item.embeddings.forEach((e) => e.dispose());
      return { ...item, images: [], embeddings: [], embeddingArrays: [] };
    }));
    setSaved(false);
  };

  // ── training ─────────────────────────────────────────────────────────────
  const train = async () => {
    stopCapture();
    const activeClasses = classes.filter((c) => c.name.trim());
    const labels = activeClasses.map((c) => c.name.trim());
    trainedLabelsRef.current = labels;

    if (activeClasses.length < 2 || new Set(labels).size !== labels.length) {
      setError('Add at least two classes with unique, non-empty names.');
      return;
    }
    if (modelType === 'single_action' && (!targetLabel || !labels.includes(targetLabel))) {
      setError('Please select a Target Label in Step 2 before training.');
      return;
    }
    
    const insufficient = activeClasses.filter((c) => c.images.length < MIN_IMAGES);
    if (insufficient.length > 0) {
      const details = insufficient.map((c) => `"${c.name}" has ${c.images.length}/${MIN_IMAGES}`).join(', ');
      setError(`Each class must have at least ${MIN_IMAGES} images to train. (${details})`);
      return;
    }

    setBusy(true);
    setError('');
    setStatus('Preparing neural network and dataset tensors…');
    setTrainingProgress({ active: true, epoch: 0, total: TOTAL_EPOCHS, acc: 0, valAcc: 0 });

    // Recompute embeddings for any restored draft samples that don't have live tensors yet
    const baseModel = await ensureBaseModel();
    for (const cls of activeClasses) {
      if (cls.embeddings.length < cls.images.length) {
        cls.embeddings.forEach((e) => { try { if (e && !e.isDisposed) e.dispose(); } catch {} });
        const rebuilt = [];
        for (let i = 0; i < cls.images.length; i += 1) {
          const arr = cls.embeddingArrays?.[i];
          if (arr) {
            rebuilt.push(tf.tensor1d(arr));
          } else if (typeof cls.images[i] === 'string') {
            const imgEl = await new Promise((resolve, reject) => {
              const img = new Image();
              img.onload = () => resolve(img);
              img.onerror = reject;
              img.src = cls.images[i];
            });
            const emb = tf.tidy(() => {
              const tensor = preprocessFrame(imgEl, IMAGE_SIZE);
              return baseModel.predict(tensor);
            });
            rebuilt.push(emb);
          }
        }
        cls.embeddings = rebuilt;
      }
    }
    
    // Give browser a frame to render the loading state before heavy tensor ops
    await new Promise((resolve) => setTimeout(resolve, 50));

    const tensorsBefore = tf.memory().numTensors;
    const started = performance.now();
    let xs, ys;

    try {
      const base = await ensureBaseModel();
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
        epochs: TOTAL_EPOCHS,
        batchSize: 32,
        validationSplit: 0.2,
        shuffle: true,
        callbacks: {
          onEpochEnd: (epoch, logs) => {
            const acc = logs.acc || logs.accuracy || 0;
            const valAcc = logs.val_acc || logs.val_accuracy || 0;
            const p = {
              epoch: epoch + 1,
              accuracy:           acc,
              validationAccuracy: valAcc,
              loss:               logs.loss || 0,
              validationLoss:     logs.val_loss || 0,
            };
            history.push(p);
            setTrainingProgress({
              active: true,
              epoch: epoch + 1,
              total: TOTAL_EPOCHS,
              acc: acc * 100,
              valAcc: valAcc * 100,
            });
            setStatus(`Training: Epoch ${epoch + 1}/${TOTAL_EPOCHS} — accuracy ${(acc * 100).toFixed(0)}%`);
          },
        },
      });

      const accuracy = head.history?.history?.val_acc?.at(-1) || head.history?.history?.val_accuracy?.at(-1) || 0;
      const fullModel = tf.model({ inputs: base.inputs, outputs: head.apply(base.outputs) });
      trainedModelRef.current = fullModel;
      exportedRef.current = await buildExportArtifacts(fullModel, labels, { validationAccuracy: accuracy }, trainerTag);

      setMetrics({
        validationAccuracy: accuracy,
        trainingSeconds: (performance.now() - started) / 1000,
        tensorsBefore,
        tensorsAfter: tf.memory().numTensors,
        history,
      });
      setPhase('tested');
      setIsTrained(true);
      setStatus('Training complete! Test the model live, then save it.');
    } catch (err) {
      setError(`Training failed: ${err.message}`);
    } finally {
      xs?.dispose();
      ys?.dispose();
      setBusy(false);
      setTrainingProgress((prev) => ({ ...prev, active: false }));
    }
  };

  // ── live test ─────────────────────────────────────────────────────────────
  const stopLiveTest = () => {
    liveActiveRef.current = false;
    if (liveTimerRef.current) {
      window.clearTimeout(liveTimerRef.current);
      liveTimerRef.current = null;
    }
    try {
      if (liveModelRef.current && !liveModelRef.current.isDisposed) {
        liveModelRef.current.dispose();
      }
    } catch {}
    liveModelRef.current = null;
    setLiveTest((cur) => ({ ...cur, active: false }));
    setStatus('Live test stopped.');
  };

  const runLiveTestLoop = async (model, frameCount = 0) => {
    if (!liveActiveRef.current || !videoRef.current || unmountedRef.current || !model || model.isDisposed) return;
    try {
      const probs = await predictFrame({ model, imageSize: IMAGE_SIZE }, videoRef.current);
      if (!liveActiveRef.current || unmountedRef.current) return;
      const best  = Array.from(probs).reduce(
        (w, v, i) => (v > w.value ? { value: v, index: i } : w),
        { value: -1, index: 0 }
      );
      const nextFrame = frameCount + 1;
      const currentLabels = trainedLabelsRef.current.length > 0
        ? trainedLabelsRef.current
        : classesRef.current.filter((c) => c.name.trim()).map((c) => c.name.trim());
      const detectedLabel = currentLabels[best.index] ?? '?';
      const classProbabilities = currentLabels.map((name, i) => ({
        name,
        prob: probs[i] || 0,
      }));
      setLiveTest({
        active: true,
        label: detectedLabel,
        confidence: best.value,
        frames: nextFrame,
        classProbabilities,
      });
      setStatus(`Live: ${detectedLabel} (${(best.value * 100).toFixed(1)}%)`);
      if (liveActiveRef.current && !unmountedRef.current) {
        liveTimerRef.current = window.setTimeout(() => runLiveTestLoop(model, nextFrame), 200);
      }
    } catch (err) {
      if (liveActiveRef.current && !unmountedRef.current) {
        setError(`Live test failed: ${err.message}`);
        stopLiveTest();
      }
    }
  };

  const testExport = async () => {
    if (!exportedRef.current || liveActiveRef.current || unmountedRef.current) return;
    if (phase !== 'capture' && phase !== 'tested') {
      setError('Please start the camera before testing.');
      return;
    }
    setBusy(true);
    setError('');
    try {
      liveModelRef.current = await tf.loadLayersModel(
        tf.io.browserFiles([exportedRef.current.model, exportedRef.current.weights])
      );
      if (unmountedRef.current) return;
      liveActiveRef.current = true;
      setLiveTest({ active: true, label: '', confidence: 0, frames: 0 });
      setStatus('Live test running…');
      await runLiveTestLoop(liveModelRef.current);
    } catch (err) {
      if (unmountedRef.current) return;
      try {
        if (liveModelRef.current && !liveModelRef.current.isDisposed) {
          liveModelRef.current.dispose();
        }
      } catch {}
      liveModelRef.current = null;
      setError(`Live test failed: ${err.message}`);
    } finally {
      if (!unmountedRef.current) setBusy(false);
    }
  };

  // ── save ──────────────────────────────────────────────────────────────────
  const save = async () => {
    if (liveActiveRef.current) {
      stopLiveTest();
    }
    if (!exportedRef.current || liveTest.frames === 0 || (modelType === 'single_action' && !targetLabel)) {
      setError('Complete a live test' + (modelType === 'single_action' ? ' and choose a target label' : '') + ' before saving.');
      return;
    }
    const activeClasses = classes.filter((c) => c.name.trim());
    const totalImages   = activeClasses.reduce((s, c) => s + c.images.length, 0);

    const defaultName = `SkillCam: ${activeClasses.map((c) => c.name.trim()).join(', ')}`;
    const finalModelName = customModelName.trim() || defaultName;

    const body = new FormData();
    body.append('name',         finalModelName);
    body.append('model_type',   modelType);
    body.append('description',  `Trained in-browser (${modelType === 'sop_sequence' ? 'SOP Process' : 'Single Action'}): ${activeClasses.length} classes, ${totalImages} images, val_acc ${(metrics.validationAccuracy * 100).toFixed(0)}%.`);
    if (targetLabel) {
      body.append('target_label', targetLabel);
    }
    body.append('status',       'active');
    body.append('model_json',   exportedRef.current.model);
    body.append('metadata_json', exportedRef.current.metadata);
    body.append('weights_bin',  exportedRef.current.weights);

    setBusy(true);
    setSaved(false);
    setSavingProgress({ active: true, progress: 15, text: 'Packaging model weights & metadata…' });

    try {
      const res = await client.post(saveEndpoint, body, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const pct = Math.round((progressEvent.loaded / progressEvent.total) * 85) + 10;
            setSavingProgress({ active: true, progress: Math.min(95, pct), text: `Uploading to server (${pct}%)…` });
          } else {
            setSavingProgress({ active: true, progress: 60, text: 'Uploading model files…' });
          }
        },
      });

      setSavingProgress({ active: true, progress: 100, text: 'Model saved successfully!' });
      const createdModel = res.data?.data || null;
      setSavedModel(createdModel);
      setSaved(true);
      setShowGuideModal(true);
      setStatus(successMessage);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err.response?.data?.message || err.message);
    } finally {
      setBusy(false);
      setTimeout(() => {
        setSavingProgress({ active: false, progress: 0, text: '' });
      }, 1500);
    }
  };

  // ── derived state ─────────────────────────────────────────────────────────
  const activeClasses = classes.filter((c) => c.name.trim());
  const activeLabels = activeClasses.map((c) => c.name.trim());
  const isCameraOn = phase === 'capture' || phase === 'tested';
  const canTrain = isCameraOn && !isTrained;
  const showSplitMode = liveTest.active || (savingProgress.active && liveTest.frames > 0);
  
  const getSampleCount = (c) => Math.max(c.images?.length || 0, c.embeddings?.length || 0);
  const hasMinImages = activeClasses.length >= 2 && activeClasses.every((c) => getSampleCount(c) >= MIN_IMAGES);
  const targetCheckRequired = modelType === 'single_action';
  const trainDisabled = busy || !canTrain || (targetCheckRequired && !targetLabel) || !hasMinImages || captureState.active;

  const getTrainBlockReason = () => {
    if (captureState.active) return 'Stop ongoing image capture before training';
    if (!isCameraOn) return 'Start camera and capture images first';
    if (activeClasses.length < 2) return 'At least 2 classes with unique names are required';
    if (!hasMinImages) {
      const needy = activeClasses.filter((c) => getSampleCount(c) < MIN_IMAGES);
      if (needy.length > 0) {
        return `Need at least ${MIN_IMAGES} images per class (${needy.map((c) => `${c.name}: ${getSampleCount(c)}/${MIN_IMAGES}`).join(', ')})`;
      }
      return `Each class must have at least ${MIN_IMAGES} images`;
    }
    if (targetCheckRequired && !targetLabel) return 'Please choose a Target Label in Step 2 before training';
    return '';
  };

  const saveDisabled = busy || saved || (targetCheckRequired && !targetLabel) || liveTest.frames === 0;
  const getSaveBlockReason = () => {
    if (targetCheckRequired && !targetLabel) return 'Choose a target label first';
    if (liveTest.frames === 0) return 'Click "Start live test" to test the model before saving';
    if (saved) return 'Model already saved';
    return '';
  };

  const saveBtnLabel = (targetCheckRequired && !targetLabel) ? 'Choose target label to save'
    : liveTest.frames === 0 ? 'Run live test first'
    : saved ? 'Saved ✓'
    : 'Save model';

  // ── render ────────────────────────────────────────────────────────────────
  return (
    <div className="trainer-container">
      <PageHeader title={title} />

      {error && <Alert>{error}</Alert>}
      {saved && (
        <div style={{
          marginBottom: 'var(--space-3)',
          padding: '14px 18px',
          borderRadius: 'var(--radius)',
          background: '#f0fdf4',
          border: '1px solid #86efac',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 12
        }}>
          <div>
            <div style={{ fontWeight: 700, color: '#166534', fontSize: '14.5px' }}>
              ✓ AI Model Saved to Your Library!
            </div>
            <div style={{ fontSize: '13px', color: '#15803d', marginTop: 2 }}>
              Step 1 complete. Turn this model into an Assessment Module with pass scores & SOP rules to attach to job vacancies.
            </div>
          </div>
          <Button
            variant="primary"
            onClick={() => navigate(
              saveEndpoint.includes('/admin')
                ? `/admin/assessment-modules/new?model_id=${savedModel?.id || ''}`
                : `/company/assessment-modules/new?model_id=${savedModel?.id || ''}`
            )}
          >
            👉 Next: Create Assessment Module →
          </Button>
        </div>
      )}

      <Card className={`trainer-card${showSplitMode ? ' is-live-testing' : ''}`}>
        {/* ── ROW 1: Stage Container (Adaptive: Split Left/Right during live testing) ── */}
        <div className={`trainer-stage-container${showSplitMode ? ' is-live-testing' : ''}`}>
          {/* CAMERA STAGE (Left during live test, Centered during training) */}
          <div className="trainer-stage">
            <div className="trainer-camera-wrap">
              <video ref={videoRef} muted playsInline className="trainer-camera-video" />
              {!isCameraOn && (
                <div className="trainer-camera-placeholder">
                  <div style={{ fontSize: '18px', fontWeight: 600 }}>Camera Inactive</div>
                  <div style={{ fontSize: '13px' }}>Click "Start camera" below to enable camera feed</div>
                </div>
              )}
              {captureState.active && captureState.countdown > 0 && (
                <div className="trainer-camera-overlay">
                  {captureState.countdown}
                </div>
              )}
              {phase === 'loading' && (
                <div className="trainer-camera-overlay small">Loading base model…</div>
              )}
              {liveTest.active && Boolean(liveTest.label) && (
                <div
                  style={{
                    position: 'absolute',
                    top: 12,
                    left: 12,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    background: 'rgba(15, 23, 42, 0.9)',
                    backdropFilter: 'blur(8px)',
                    color: '#fff',
                    padding: '6px 14px',
                    borderRadius: 24,
                    border: '1.5px solid rgba(59, 130, 246, 0.7)',
                    fontSize: '13px',
                    fontWeight: 600,
                    boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
                    pointerEvents: 'none',
                    zIndex: 20,
                  }}
                >
                  <span style={{ color: '#60a5fa', fontWeight: 600 }}>🎯 Live:</span>
                  <span style={{ color: '#fff', fontWeight: 700, fontSize: '14px' }}>{liveTest.label}</span>
                  <span
                    style={{
                      background: '#16a34a',
                      color: '#fff',
                      padding: '2px 8px',
                      borderRadius: 12,
                      fontSize: '12px',
                      fontWeight: 700,
                    }}
                  >
                    {(liveTest.confidence * 100).toFixed(0)}%
                  </span>
                </div>
              )}
            </div>

            <div
              className="trainer-camera-toolbar"
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                width: '100%',
                marginTop: 10,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  width: '100%',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flex: '1 1 200px', minWidth: 0 }}>
                  <select
                    aria-label="Camera source"
                    value={selectedDeviceId}
                    onChange={(e) => handleCameraSwitch(e.target.value)}
                    disabled={busy || phase === 'loading'}
                    style={{
                      height: 34,
                      flex: 1,
                      minWidth: 150,
                      maxWidth: 260,
                      padding: '0 10px',
                      borderRadius: 8,
                      border: '1px solid #cbd5e1',
                      fontSize: '12.5px',
                      background: '#ffffff',
                      color: '#0f172a',
                    }}
                  >
                    {videoDevices.length === 0 ? (
                      <option value="">Default Camera</option>
                    ) : (
                      videoDevices.map((cam, idx) => (
                        <option key={cam.deviceId || idx} value={cam.deviceId}>
                          {cam.label || `Camera ${idx + 1}`}
                        </option>
                      ))
                    )}
                  </select>
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={refreshVideoDevices}
                    disabled={busy}
                    title="Refresh connected cameras (USB / Phone / Webcam)"
                    style={{ height: 34, padding: '0 10px' }}
                  >
                    ↻
                  </Button>
                </div>

                {!isCameraOn ? (
                  <Button variant="primary" size="sm" onClick={() => startCamera()} disabled={busy || phase === 'loading'} style={{ height: 34 }}>
                    ▶ Start camera
                  </Button>
                ) : (
                  <Button variant="danger" size="sm" onClick={stopCamera} disabled={busy} style={{ height: 34 }}>
                    ⏹ Stop camera
                  </Button>
                )}
              </div>

              <div className="trainer-status-text" style={{ fontSize: '12.5px', color: '#64748b', textAlign: 'left' }}>
                {status}
              </div>
            </div>
          </div>

          {/* LIVE TEST DASHBOARD (Right side during active live test or while saving) */}
          {showSplitMode && (
            <div className="trainer-live-dashboard">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingBottom: 8, borderBottom: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '15px', fontWeight: 700, color: 'var(--color-text)' }}>
                    🎯 Live Model Evaluation
                  </span>
                  <span style={{ fontSize: '11px', background: '#dbeafe', color: '#1e40af', padding: '2px 8px', borderRadius: 10, fontWeight: 600 }}>
                    {modelType === 'single_action' ? 'Single Action' : 'SOP Process'}
                  </span>
                </div>
                <Button variant="danger" size="sm" onClick={stopLiveTest} disabled={busy} style={{ fontSize: '12px', height: '28px' }}>
                  ⏹ Stop Live Test
                </Button>
              </div>

              {/* Live Detection Results Card */}
              <div
                className="trainer-live-result"
                style={{
                  padding: '14px 16px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 12,
                  background: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: 8,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 600, color: 'var(--color-primary)', fontSize: '13px' }}>Detected Action:</span>
                  <span style={{ fontSize: '18px', fontWeight: 700, color: '#1e3a8a' }}>
                    {liveTest.label || 'Detecting...'}
                  </span>
                  <span
                    className="badge badge-green"
                    style={{ fontSize: '13px', padding: '3px 10px', fontWeight: 700 }}
                  >
                    {(liveTest.confidence * 100).toFixed(1)}%
                  </span>
                  <span className="text-muted" style={{ fontSize: '12px', marginLeft: 'auto' }}>
                    {liveTest.frames} frames tested
                  </span>
                </div>

                {/* Class Probabilities Breakdown */}
                {Array.isArray(liveTest.classProbabilities) && liveTest.classProbabilities.length > 1 && (
                  <div style={{
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 6,
                    paddingTop: 8,
                    borderTop: '1px solid #e2e8f0',
                  }}>
                    <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                      Class Probabilities Breakdown:
                    </div>
                    {liveTest.classProbabilities.map((cp, idx) => {
                      const isWinner = cp.name === liveTest.label;
                      const pct = Math.round(cp.prob * 100);
                      return (
                        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '12.5px' }}>
                          <span style={{
                            minWidth: 80,
                            fontWeight: isWinner ? 700 : 500,
                            color: isWinner ? '#1d4ed8' : '#334155',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}>
                            {cp.name}
                          </span>
                          <div style={{ flex: 1, height: 8, background: '#e2e8f0', borderRadius: 4, overflow: 'hidden' }}>
                            <div style={{
                              width: `${pct}%`,
                              height: '100%',
                              background: isWinner ? '#2563eb' : '#94a3b8',
                              transition: 'width 0.15s ease',
                            }} />
                          </div>
                          <span style={{ minWidth: 38, textAlign: 'right', fontWeight: isWinner ? 700 : 500, color: isWinner ? '#1d4ed8' : '#64748b' }}>
                            {pct}%
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Action Buttons: Save & Edit */}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <Button variant="primary" onClick={save} disabled={saveDisabled} title={getSaveBlockReason()} style={{ flex: 1 }}>
                  {saveBtnLabel}
                </Button>
                <Button
                  variant="outline"
                  onClick={unlockAndEdit}
                  disabled={busy}
                  title="Stop test and unlock classes to re-train"
                  style={{ fontSize: '12px' }}
                >
                  ✏ Edit Classes & Re-train
                </Button>
              </div>

              {/* Model Name Input if not saved */}
              {!saved && (
                <div>
                  <label style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569', display: 'block', marginBottom: 3 }}>
                    Model Name (Optional):
                  </label>
                  <input
                    className="input"
                    type="text"
                    value={customModelName}
                    placeholder={`SkillCam: ${activeClasses.map((c) => c.name.trim()).join(', ')}`}
                    onChange={(e) => setCustomModelName(e.target.value)}
                    style={{ fontSize: '12.5px', padding: '5px 8px' }}
                  />
                </div>
              )}

              {/* Saving progress */}
              {savingProgress.active && (
                <div className="trainer-training-progress saving">
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, color: '#1d4ed8' }}>
                    <span>{savingProgress.text}</span>
                    <span>{savingProgress.progress}%</span>
                  </div>
                  <div className="trainer-training-bar saving">
                    <div
                      className="trainer-training-fill saving"
                      style={{ width: `${savingProgress.progress}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── ROW 2: Step-by-Step Workflow (From Left to Right) — Hidden during active live test / saving ── */}
        {!showSplitMode && (
          <div className="trainer-workflow-row">
            {/* STEP 1 (LEFT): Class Definition & Sample Capture */}
            <div className="trainer-step-panel">
            <div className="trainer-step-header">
              <span>Step 1: Define Classes & Capture Samples {isTrained && <span style={{ color: 'var(--color-success)', fontWeight: 500, fontSize: '12px' }}>[Locked - Model Trained]</span>}</span>
              {classes.length < MAX_CLASSES && !isTrained && (
                <Button size="sm" onClick={addClass} disabled={busy || captureState.active}>
                  + Add class ({classes.length}/{MAX_CLASSES})
                </Button>
              )}
            </div>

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
                    onStartCapture={startCapture}
                    onStartTimedCapture={startTimedCapture}
                    onStopCapture={stopCapture}
                    onRemoveLast={removeLastImage}
                    onClear={clearClassImages}
                    onRemoveClass={removeClass}
                    countdownDelay={item.countdownDelay ?? 3}
                    onCountdownDelayChange={updateCountdownDelay}
                    classError={classErrors[index]}
                    isLocked={isTrained}
                  />
                ))}
              </div>
            </div>

          {/* STEP 2 & 3 (RIGHT): Select Target & Train/Export */}
          <div className="trainer-step-panel">
            <div className="trainer-step-header">
              <span>Step 2 & 3: Target & Export</span>
            </div>

            <div className="trainer-decision-card">
              {/* Step 2: Model Purpose & Target Configuration */}
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--color-text)', display: 'block', marginBottom: 6 }}>
                  Step 2: Model Purpose & Target Config
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
                  <button
                    type="button"
                    onClick={() => { setModelType('single_action'); setSaved(false); }}
                    style={{
                      padding: '6px 8px',
                      borderRadius: '6px',
                      border: '1.5px solid',
                      borderColor: modelType === 'single_action' ? '#2563eb' : '#cbd5e1',
                      background: modelType === 'single_action' ? '#eff6ff' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: modelType === 'single_action' ? '#1d4ed8' : '#334155' }}>
                      🎯 Single Action
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                      1 target skill pose
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => { setModelType('sop_sequence'); setSaved(false); setTargetLabel(''); }}
                    style={{
                      padding: '6px 8px',
                      borderRadius: '6px',
                      border: '1.5px solid',
                      borderColor: modelType === 'sop_sequence' ? '#2563eb' : '#cbd5e1',
                      background: modelType === 'sop_sequence' ? '#eff6ff' : '#ffffff',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: modelType === 'sop_sequence' ? '#1d4ed8' : '#334155' }}>
                      🔄 SOP Process
                    </div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>
                      All classes are steps
                    </div>
                  </button>
                </div>

                {modelType === 'single_action' ? (
                  <div>
                    <Select
                      label="Choose Target Label *"
                      value={targetLabel}
                      required
                      onChange={(e) => { setSaved(false); setError(''); setTargetLabel(e.target.value); }}
                      options={[
                        { value: '', label: 'Select which class is the correct skill...' },
                        ...activeLabels.map((l) => ({ value: l, label: l })),
                      ]}
                    />
                    <span className="text-muted" style={{ fontSize: '11px', display: 'block', marginTop: 4 }}>
                      SkillCam checks student confidence against <strong>this single target label</strong>.
                    </span>
                  </div>
                ) : (
                  <div style={{ padding: '8px 10px', background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '12px', fontWeight: 600, color: '#1e40af' }}>
                      ✓ Multi-Step Process Model
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748b', marginTop: 2, lineHeight: 1.4 }}>
                      All trained classes will serve as sequential steps. In SOP assessments, every step is dynamically tracked. No static target label needed.
                    </div>
                  </div>
                )}
              </div>

              {/* Step 3: Train, Test & Save */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <span style={{ fontSize: '13px', fontWeight: 600 }}>Step 3: Train & Save Model</span>
                
                <div className="trainer-action-buttons">
                  {!isTrained ? (
                    <Button
                      variant={trainDisabled ? 'default' : 'primary'}
                      onClick={train}
                      disabled={trainDisabled}
                      title={getTrainBlockReason() || 'Train and export your model'}
                    >
                      {busy && trainingProgress.active ? 'Training in progress…' : 'Train & export'}
                    </Button>
                  ) : (
                    <Button
                      variant="default"
                      onClick={unlockAndEdit}
                      disabled={busy}
                      title="Unlock classes to make changes (will require re-training)"
                    >
                      Edit classes
                    </Button>
                  )}

                  {isTrained && !liveTest.active && (
                    <Button onClick={testExport} disabled={busy || !isCameraOn}>Start live test</Button>
                  )}
                  {isTrained && liveTest.active && (
                    <Button variant="danger" onClick={stopLiveTest} disabled={busy}>⏹ Stop live test</Button>
                  )}

                  {isTrained && (
                    <Button variant="primary" onClick={save} disabled={saveDisabled} title={getSaveBlockReason()}>
                      {saveBtnLabel}
                    </Button>
                  )}
                </div>

                {isTrained && !saved && (
                  <div style={{ marginTop: 2 }}>
                    <label style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569', display: 'block', marginBottom: 3 }}>
                      Model Name (Optional):
                    </label>
                    <input
                      className="input"
                      type="text"
                      value={customModelName}
                      placeholder={`SkillCam: ${activeClasses.map((c) => c.name.trim()).join(', ')}`}
                      onChange={(e) => setCustomModelName(e.target.value)}
                      style={{ fontSize: '12.5px', padding: '5px 8px' }}
                    />
                  </div>
                )}

                {/* Training progress bar when busy */}
                {trainingProgress.active && (
                  <div className="trainer-training-progress">
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, color: '#166534' }}>
                      <span>
                        {trainingProgress.epoch === 0
                          ? 'Preparing dataset & model…'
                          : `Epoch ${trainingProgress.epoch} / ${trainingProgress.total}`}
                      </span>
                      <span>
                        {trainingProgress.epoch === 0
                          ? 'Starting…'
                          : `Accuracy: ${trainingProgress.acc.toFixed(1)}%`}
                      </span>
                    </div>
                    <div className="trainer-training-bar">
                      <div
                        className="trainer-training-fill"
                        style={{ width: `${trainingProgress.epoch === 0 ? 8 : Math.round((trainingProgress.epoch / trainingProgress.total) * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Saving upload progress bar */}
                {savingProgress.active && (
                  <div className="trainer-training-progress saving">
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', fontWeight: 600, color: '#1d4ed8' }}>
                      <span>{savingProgress.text}</span>
                      <span>{savingProgress.progress}%</span>
                    </div>
                    <div className="trainer-training-bar saving">
                      <div
                        className="trainer-training-fill saving"
                        style={{ width: `${savingProgress.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Helpful hints (single unified hint, never renders an empty hint) */}
                {(() => {
                  if (busy || trainingProgress.active) return null;
                  const hintText = !isTrained
                    ? (trainDisabled ? getTrainBlockReason() : '')
                    : (saveDisabled && !saved ? getSaveBlockReason() : '');
                  if (!hintText || !hintText.trim()) return null;
                  return (
                    <div className="trainer-hint">
                      ℹ {hintText}
                    </div>
                  );
                })()}
              </div>

              {/* Live test results (prominently visible) */}
              {liveTest.frames > 0 && (
                <div
                  className="trainer-live-result"
                  style={{
                    padding: '14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                    background: '#f8fafc',
                    border: '1px solid #cbd5e1',
                    borderRadius: 8,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 600, color: 'var(--color-primary)' }}>Live Detection:</span>
                    <span style={{ fontSize: '18px', fontWeight: 700, color: '#1e3a8a' }}>
                      {liveTest.label}
                    </span>
                    <span
                      className="badge badge-green"
                      style={{ fontSize: '13px', padding: '3px 10px', fontWeight: 700 }}
                    >
                      {(liveTest.confidence * 100).toFixed(1)}%
                    </span>
                    <span className="text-muted" style={{ fontSize: '12px', marginLeft: 'auto' }}>
                      {liveTest.frames} frames tested
                    </span>
                  </div>

                  {/* Teachable Machine Style: Real-Time Multi-Class Probabilities Breakdown */}
                  {Array.isArray(liveTest.classProbabilities) && liveTest.classProbabilities.length > 1 && (
                    <div style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 6,
                      paddingTop: 8,
                      borderTop: '1px solid #e2e8f0',
                    }}>
                      <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                        Class Probabilities Breakdown:
                      </div>
                      {liveTest.classProbabilities.map((cp, idx) => {
                        const isWinner = cp.name === liveTest.label;
                        const pct = Math.round(cp.prob * 100);
                        return (
                          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '12.5px' }}>
                            <span style={{
                              minWidth: 80,
                              fontWeight: isWinner ? 700 : 500,
                              color: isWinner ? '#1d4ed8' : '#334155',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}>
                              {cp.name}
                            </span>
                            <div style={{ flex: 1, height: 7, background: '#e2e8f0', borderRadius: 4, overflow: 'hidden' }}>
                              <div style={{
                                width: `${pct}%`,
                                height: '100%',
                                background: isWinner ? '#2563eb' : '#94a3b8',
                                transition: 'width 0.15s ease',
                              }} />
                            </div>
                            <span style={{ minWidth: 38, textAlign: 'right', fontWeight: isWinner ? 700 : 500, color: isWinner ? '#1d4ed8' : '#64748b' }}>
                              {pct}%
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Training metrics */}
              {metrics.trainingSeconds > 0 && (
                <div className="trainer-metrics">
                  <p className="text-muted" style={{ margin: '0 0 6px' }}>
                    Training: {metrics.trainingSeconds.toFixed(1)}s · val acc: <strong>{(metrics.validationAccuracy * 100).toFixed(1)}%</strong>
                  </p>
                  <details>
                    <summary style={{ cursor: 'pointer', color: 'var(--color-primary)' }}>View {metrics.history.length} epochs breakdown</summary>
                    <TableLikeMetrics history={metrics.history} />
                  </details>
                </div>
              )}
            </div>
          </div>

        </div>
        )}
      </Card>

      {showGuideModal && savedModel && (
        <Modal
          title="🎉 AI Model Saved to Library!"
          confirmText="👉 Next: Create Assessment Module"
          confirmVariant="primary"
          onConfirm={() => navigate(
            saveEndpoint.includes('/admin')
              ? `/admin/assessment-modules/new?model_id=${savedModel.id}`
              : `/company/assessment-modules/new?model_id=${savedModel.id}`
          )}
          onClose={() => setShowGuideModal(false)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <p style={{ margin: 0, fontSize: '14.5px', color: '#1e293b' }}>
              Your AI model <strong>&quot;{savedModel.name}&quot;</strong> {savedModel.target_label ? <span>with target label <strong>&quot;{savedModel.target_label}&quot;</strong></span> : <span>(SOP Process Model)</span>} is saved and ready!
            </p>
            <div style={{ padding: '14px 16px', background: '#f0fdf4', border: '1px solid #86efac', borderRadius: 8, fontSize: '13.5px', color: '#166534', lineHeight: 1.6 }}>
              <strong>Recommended Next Step (2-step workflow):</strong><br />
              Turn this AI model into an <strong>Assessment Module</strong> to define the duration (5-300s), pass score threshold, and SOP sequence rules. Once created, you can attach it to any job vacancy to evaluate candidates!
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
