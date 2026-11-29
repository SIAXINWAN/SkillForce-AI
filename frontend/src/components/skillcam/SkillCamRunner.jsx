import { useEffect, useRef, useState } from 'react';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { listVideoInputs, waitForCameraFrame } from '../../utils/cameraDevices';
import { loadSkillCamModel, predictFrame, SAMPLE_INTERVAL_MS } from '../../utils/skillcam';
import { Alert, Button, Card } from '../ui';

const MIN_FRAMES = 5;
const MAX_FRAMES = 600;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function friendlyError(err) {
  if (err?.name === 'NotAllowedError') {
    return 'Camera permission was denied. Allow camera access in your browser and try again.';
  }
  if (err?.name === 'NotFoundError') return 'No camera was found on this device.';
  if (err?.name === 'NotReadableError') return 'The camera is being used by another application.';
  return err?.message || 'Failed to start SkillCam.';
}

export default function SkillCamRunner({
  applicationId,
  assessment,
  framePassConfidence,
  onCompleted,
  onCancel,
}) {
  const cameraSupported = Boolean(navigator.mediaDevices?.getUserMedia);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cameraStartingRef = useRef(false);
  const cameraRequestIdRef = useRef(0);
  const modelRef = useRef(null);
  const targetIndexRef = useRef(-1);
  const busyRef = useRef(false);
  const recordingRef = useRef(false);
  const recordStartRef = useRef(0);
  const framesRef = useRef([]);
  const timelineRef = useRef([]);
  const submitTimerRef = useRef(null);
  const mountedRef = useRef(false);
  const peakConfidenceRef = useRef(-1);
  const peakFrameRef = useRef(null);
  const keyframesRef = useRef([]);
  const capturedStagesRef = useRef({ start: false, middle: false, end: false });
  const smoothedConfidenceRef = useRef(null);

  const sopSteps = Array.isArray(assessment.sop_sequence) ? assessment.sop_sequence : [];
  const isSopMode = assessment.assessment_type === 'sop_sequence' || sopSteps.length > 0;
  const [currentSopStep, setCurrentSopStep] = useState(0);
  const [completedSopSteps, setCompletedSopSteps] = useState([]);
  const [sopViolation, setSopViolation] = useState('');
  const sopStepRef = useRef(0);
  const sopCompletedRef = useRef([]);
  const sopStepFramesRef = useRef(0);
  const sopViolationFramesRef = useRef(0);

  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  // phase: loading | ready | countdown | recording | submitting
  const [phase, setPhase] = useState('loading');
  const [fatalError, setFatalError] = useState(
    cameraSupported
      ? ''
      : 'Camera is not available. Open the system at http://localhost:5173 (or HTTPS) in a browser that supports the camera.'
  );
  const [submitError, setSubmitError] = useState('');
  const [liveConfidence, setLiveConfidence] = useState(0);
  const [liveDetectedLabel, setLiveDetectedLabel] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [remaining, setRemaining] = useState(assessment.duration_seconds);
  const [frameCount, setFrameCount] = useState(0);
  const [cameras, setCameras] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');

  const backupStorageKey = `skillforce_offline_backup_${applicationId}_${assessment.id}`;
  const [cachedPayload, setCachedPayload] = useState(() => {
    try {
      const saved = sessionStorage.getItem(`skillforce_offline_backup_${applicationId}_${assessment.id}`);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  // Downsample & compress canvas images to prevent megabyte-heavy payloads on HD webcams
  const captureFrame = (video, maxWidth = 640, quality = 0.72) => {
    try {
      if (!video) return null;
      let width = video.videoWidth || 640;
      let height = video.videoHeight || 480;

      if (width > maxWidth) {
        height = Math.round((height * maxWidth) / width);
        width = maxWidth;
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(video, 0, 0, width, height);
      return canvas.toDataURL('image/jpeg', quality);
    } catch {
      return null;
    }
  };

  const refreshDevices = async (activeDeviceId = '') => {
    try {
      const videoInputs = await listVideoInputs();
      setCameras(videoInputs);
      setSelectedDeviceId((current) => {
        if (activeDeviceId && videoInputs.some((device) => device.deviceId === activeDeviceId)) return activeDeviceId;
        return videoInputs.some((device) => device.deviceId === current)
          ? current
          : videoInputs[0]?.deviceId || '';
      });
      return videoInputs;
    } catch (err) {
      console.warn('Could not enumerate cameras', err);
      return [];
    }
  };

  const startCamera = async (deviceIdOverride = null) => {
    if (cameraStartingRef.current) return false;
    const requestId = cameraRequestIdRef.current + 1;
    cameraRequestIdRef.current = requestId;
    cameraStartingRef.current = true;
    setIsCameraStarting(true);
    const isCurrentRequest = () => (
      mountedRef.current && cameraRequestIdRef.current === requestId
    );

    try {
      setFatalError('');
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      let videoInputs = [];
      try {
        videoInputs = await listVideoInputs();
      } catch (err) {
        console.warn('Could not enumerate cameras before startup', err);
      }
      if (!isCurrentRequest()) return false;

      const selectedAvailable = videoInputs.some((device) => device.deviceId === selectedDeviceId);
      const targetDevice = deviceIdOverride
        || (selectedAvailable ? selectedDeviceId : videoInputs[0]?.deviceId)
        || null;
      const candidateIds = [...new Set([
        ...(targetDevice ? [targetDevice] : []),
        ...videoInputs.map((device) => device.deviceId).filter(Boolean),
      ])];
      if (candidateIds.length === 0) candidateIds.push(null);

      let lastError = null;
      for (const candidateId of candidateIds) {
        let stream = null;
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: {
              ...(candidateId ? { deviceId: { exact: candidateId } } : {}),
              width: 640,
              height: 480,
            },
            audio: false,
          });
          if (!isCurrentRequest()) {
            stream.getTracks().forEach((track) => track.stop());
            return false;
          }
          streamRef.current = stream;
          if (!videoRef.current) throw new Error('Camera preview is not ready.');

          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          if (!isCurrentRequest()) return false;
          await waitForCameraFrame(videoRef.current, stream);
          if (!isCurrentRequest()) return false;

          const activeDeviceId = stream.getVideoTracks()[0]?.getSettings?.().deviceId || candidateId || '';
          setSelectedDeviceId(activeDeviceId);
          setIsCameraOn(true);
          await refreshDevices(activeDeviceId);
          if (!isCurrentRequest()) return false;
          return true;
        } catch (err) {
          lastError = err;
          if (stream) {
            stream.getTracks().forEach((track) => track.stop());
            if (streamRef.current === stream) streamRef.current = null;
            if (videoRef.current?.srcObject === stream) videoRef.current.srcObject = null;
          }
          if (!isCurrentRequest()) return false;
          if (err?.name === 'NotAllowedError' || err?.name === 'AbortError') break;
        }
      }

      if (!isCurrentRequest()) return false;
      setFatalError(friendlyError(lastError || new Error('No camera could provide a live video feed.')));
      setIsCameraOn(false);
      return false;
    } catch (err) {
      if (!isCurrentRequest()) return false;
      setFatalError(friendlyError(err));
      setIsCameraOn(false);
      return false;
    } finally {
      if (cameraRequestIdRef.current === requestId) {
        cameraStartingRef.current = false;
        if (mountedRef.current) setIsCameraStarting(false);
      }
    }
  };

  const stopCamera = () => {
    cameraRequestIdRef.current += 1;
    cameraStartingRef.current = false;
    if (mountedRef.current) setIsCameraStarting(false);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
    setLiveConfidence(0);
    setLiveDetectedLabel('');
  };

  // Lifecycle: load model & start initial camera stream
  useEffect(() => {
    if (!cameraSupported) return undefined;
    mountedRef.current = true;
    let timer = null;
    let cancelled = false;
    const durationMs = assessment.duration_seconds * 1000;

    const tick = async () => {
      const video = videoRef.current;
      const loaded = modelRef.current;
      if (busyRef.current || !video || !loaded || video.readyState < 2 || !streamRef.current) return;

      busyRef.current = true;
      try {
        const probs = await predictFrame(loaded, video);

        // In multi-step SOP mode, dynamically track confidence of the current active SOP step
        let activeIdx = targetIndexRef.current;
        if (sopSteps.length > 0 && sopStepRef.current < sopSteps.length) {
          const stepLabel = sopSteps[sopStepRef.current];
          const idx = loaded.labels.indexOf(stepLabel);
          if (idx !== -1) activeIdx = idx;
        }

        const rawConfidence = probs[activeIdx] * 100;
        smoothedConfidenceRef.current = smoothedConfidenceRef.current === null
          ? rawConfidence
          : (smoothedConfidenceRef.current * 0.35 + rawConfidence * 0.65);
        const confidence = Math.round(smoothedConfidenceRef.current * 10) / 10;
        setLiveConfidence(confidence);

        const bestClassIdx = probs.reduce((maxI, p, i, arr) => (p > arr[maxI] ? i : maxI), 0);
        const bestLabel = loaded.labels[bestClassIdx] || 'Detecting';
        setLiveDetectedLabel(bestLabel);

        if (recordingRef.current) {
          framesRef.current.push(confidence);
          timelineRef.current.push({
            t: Math.round((performance.now() - recordStartRef.current) / 100) / 10,
            label: bestLabel,
            confidence: Math.round(confidence * 10) / 10,
          });
          setFrameCount(framesRef.current.length);
          const left = durationMs - (performance.now() - recordStartRef.current);
          setRemaining(Math.max(0, Math.ceil(left / 1000)));

          // State Machine: sequence validation
          if (sopSteps.length > 0) {
            const expectedLabel = sopSteps[sopStepRef.current];
            if (bestLabel === expectedLabel) {
              sopStepFramesRef.current += 1;
              sopViolationFramesRef.current = 0;
              if (sopStepFramesRef.current >= 3 && !sopCompletedRef.current.includes(sopStepRef.current)) {
                const completedIdx = sopStepRef.current;
                sopCompletedRef.current.push(completedIdx);
                setCompletedSopSteps([...sopCompletedRef.current]);

                // Keyframe Capture: capture crystal-clear image while student is demonstrating this exact SOP step!
                const stepImg = captureFrame(video);
                if (stepImg) {
                  keyframesRef.current.push({
                    stage: `Step ${completedIdx + 1} (${expectedLabel})`,
                    time: Math.round(((performance.now() - recordStartRef.current) / 1000) * 10) / 10,
                    image: stepImg,
                  });
                }

                if (sopStepRef.current < sopSteps.length - 1) {
                  sopStepRef.current += 1;
                  setCurrentSopStep(sopStepRef.current);
                  sopStepFramesRef.current = 0;
                  // reset smoothed confidence when switching steps to reflect new target immediately
                  smoothedConfidenceRef.current = null;
                }
              }
            } else {
              // Debounce sequence violation: only trigger when a future step is recognized with high confidence for 3 frames
              const futureIndex = sopSteps.indexOf(bestLabel);
              if (futureIndex > sopStepRef.current && confidence >= 70) {
                sopViolationFramesRef.current += 1;
                if (sopViolationFramesRef.current >= 3) {
                  const skippedStep = sopSteps[sopStepRef.current];
                  setSopViolation(`Sequence warning: detected "${bestLabel}" before finishing "${skippedStep}"`);
                }
              } else {
                sopViolationFramesRef.current = 0;
              }
            }
          } else {
            // Single Action Mode (No SOP): Capture Beginning, Operation, and Ending stages
            const elapsed = performance.now() - recordStartRef.current;
            const progressPct = elapsed / durationMs;
            if (!capturedStagesRef.current.start && progressPct >= 0.15) {
              capturedStagesRef.current.start = true;
              const img = captureFrame(video);
              if (img) {
                keyframesRef.current.push({
                  stage: 'Beginning Stage',
                  time: Math.round((elapsed / 1000) * 10) / 10,
                  image: img,
                });
              }
            }
            if (!capturedStagesRef.current.middle && (confidence >= 75 || progressPct >= 0.5)) {
              capturedStagesRef.current.middle = true;
              const img = captureFrame(video);
              if (img) {
                keyframesRef.current.push({
                  stage: 'Operation Stage',
                  time: Math.round((elapsed / 1000) * 10) / 10,
                  image: img,
                });
              }
            }
            if (!capturedStagesRef.current.end && progressPct >= 0.85) {
              capturedStagesRef.current.end = true;
              const img = captureFrame(video);
              if (img) {
                keyframesRef.current.push({
                  stage: 'Ending Stage',
                  time: Math.round((elapsed / 1000) * 10) / 10,
                  image: img,
                });
              }
            }
          }

          // Capture peak confidence frame as proof of work
          if (confidence > peakConfidenceRef.current) {
            peakConfidenceRef.current = confidence;
            peakFrameRef.current = captureFrame(video);
          }
        }
      } catch (err) {
        console.error('SkillCam frame analysis failed', err);
      } finally {
        busyRef.current = false;
      }
    };

    const init = async () => {
      try {
        const ok = await startCamera();
        if (cancelled || !ok) return;

        const loaded = await loadSkillCamModel(
          assessment.ai_model.model_url,
          assessment.ai_model.metadata_url
        );
        if (cancelled) return;

        const effectiveTarget = assessment.target_label || assessment.ai_model?.target_label;
        let index = -1;
        if (isSopMode && sopSteps.length > 0) {
          index = loaded.labels.indexOf(sopSteps[0]);
          if (index === -1) index = 0;
        } else if (effectiveTarget) {
          index = loaded.labels.indexOf(effectiveTarget);
          if (index === -1) index = 0;
        } else {
          index = 0;
        }

        modelRef.current = loaded;
        targetIndexRef.current = index;
        setPhase('ready');
        timer = setInterval(tick, SAMPLE_INTERVAL_MS);
      } catch (err) {
        if (cancelled) return;
        stopCamera();
        setFatalError(friendlyError(err));
      }
    };

    init();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      recordingRef.current = false;
      clearInterval(timer);
      clearTimeout(submitTimerRef.current);
      stopCamera();
    };
  }, [assessment, cameraSupported]);

  const submitWithPayload = async (payload) => {
    setPhase('submitting');
    setSubmitError('');
    try {
      const res = await client.post(
        `/student/applications/${applicationId}/assessment-results`,
        payload,
        { timeout: 60000 }
      );
      try {
        sessionStorage.removeItem(backupStorageKey);
      } catch {
        // ignore storage errors
      }
      setCachedPayload(null);
      onCompleted(res.data.data);
    } catch (err) {
      if (!mountedRef.current) return;
      setSubmitError(parseApiError(err).message);
      setPhase('ready');
    }
  };

  const submit = async () => {
    recordingRef.current = false;
    const frames = framesRef.current
      .slice(0, MAX_FRAMES)
      .map((c) => Math.round(c * 100) / 100);

    if (frames.length < MIN_FRAMES) {
      setSubmitError('Too few frames were captured (the device may be too slow). Please try again.');
      setPhase('ready');
      return;
    }

    if (keyframesRef.current.length === 0 && videoRef.current) {
      const fallbackImg = captureFrame(videoRef.current);
      if (fallbackImg) {
        keyframesRef.current.push({
          stage: 'Completion Stage',
          time: Math.round(((performance.now() - recordStartRef.current) / 1000) * 10) / 10,
          image: fallbackImg,
        });
      }
    }
    const evidenceImage = peakFrameRef.current || captureFrame(videoRef.current);
    const payload = {
      assessment_module_id: assessment.id,
      frame_confidences: frames,
      evidence_image: evidenceImage,
      timeline: timelineRef.current,
      keyframes: keyframesRef.current,
    };

    try {
      sessionStorage.setItem(backupStorageKey, JSON.stringify(payload));
    } catch {
      // ignore storage errors
    }
    setCachedPayload(payload);

    await submitWithPayload(payload);
  };

  const retrySubmit = () => {
    if (cachedPayload) {
      submitWithPayload(cachedPayload);
    }
  };

  const discardBackup = () => {
    try {
      sessionStorage.removeItem(backupStorageKey);
    } catch {
      // ignore
    }
    setCachedPayload(null);
    setSubmitError('');
  };

  const startRecording = async () => {
    setSubmitError('');
    smoothedConfidenceRef.current = null;
    if (!isCameraOn) {
      const ok = await startCamera();
      if (!ok) return;
    }

    for (let n = 3; n >= 1; n -= 1) {
      setPhase('countdown');
      setCountdown(n);
      await sleep(1000);
      if (!mountedRef.current) return;
    }

    framesRef.current = [];
    timelineRef.current = [];
    keyframesRef.current = [];
    capturedStagesRef.current = { start: false, middle: false, end: false };
    peakConfidenceRef.current = -1;
    peakFrameRef.current = null;
    sopStepRef.current = 0;
    sopCompletedRef.current = [];
    sopStepFramesRef.current = 0;
    setCurrentSopStep(0);
    setCompletedSopSteps([]);
    setSopViolation('');
    setFrameCount(0);
    setRemaining(assessment.duration_seconds);
    recordStartRef.current = performance.now();
    recordingRef.current = true;
    setPhase('recording');
    submitTimerRef.current = setTimeout(submit, assessment.duration_seconds * 1000);
  };

  const handleEarlyFinish = () => {
    if (phase !== 'recording') return;
    clearTimeout(submitTimerRef.current);
    submit();
  };

  const timeProgress =
    phase === 'recording'
      ? ((assessment.duration_seconds - remaining) / assessment.duration_seconds) * 100
      : 0;

  const isHighConfidence = liveConfidence >= framePassConfidence;
  const isMedConfidence = liveConfidence >= 50 && liveConfidence < framePassConfidence;

  return (
    <Card>
      {fatalError && <Alert>{fatalError}</Alert>}

      <div className="skillcam-layout">
        {/* LEFT COLUMN: Camera Stage & Hardware Controls (Matching Trainer Style) */}
        <div className="skillcam-stage-column">
          <div className="skillcam-camera-wrap">
            <video
              ref={videoRef}
              muted
              playsInline
              className="skillcam-camera-video"
              style={{ display: isCameraOn ? 'block' : 'none' }}
            />

            {!isCameraOn && (
              <div className="skillcam-camera-placeholder">
                <div style={{ fontSize: '18px', fontWeight: 600, color: '#f8fafc', marginBottom: 6 }}>
                  {isCameraStarting ? 'Starting camera...' : 'Camera Inactive'}
                </div>
                <div style={{ fontSize: '13px', color: '#94a3b8' }}>
                  Click &quot;Start camera&quot; below to enable camera feed
                </div>
              </div>
            )}

            {phase === 'countdown' && (
              <div className="skillcam-overlay">
                <span className="skillcam-countdown-num">{countdown}</span>
              </div>
            )}

            {phase === 'loading' && !fatalError && (
              <div className="skillcam-overlay small">
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
                  <div className="skillcam-pulse-dot" />
                  <span>Initializing camera & loading TensorFlow AI model...</span>
                </div>
              </div>
            )}

            {phase === 'recording' && (
              <div className="skillcam-recording-badge">
                <span className="skillcam-rec-dot" /> REC · {remaining}s left
              </div>
            )}

            {phase === 'submitting' && (
              <div
                className="skillcam-overlay"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 10,
                  padding: 24,
                  textAlign: 'center',
                  background: 'rgba(15, 23, 42, 0.92)',
                  backdropFilter: 'blur(6px)',
                  color: '#fff',
                }}
              >
                <div style={{ fontSize: '32px' }}>⏳</div>
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#f8fafc' }}>
                  Submitting Demonstration...
                </div>
                <div style={{ fontSize: '13px', color: '#93c5fd', maxWidth: 360, lineHeight: 1.5 }}>
                  Please be patient. AI is evaluating your visual performance and calculating your score.
                </div>
              </div>
            )}
          </div>

          {/* Camera Stage Toolbar (Aligned with Trainer) */}
          <div className="skillcam-camera-toolbar">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: isCameraOn ? '#22c55e' : '#94a3b8',
                  boxShadow: isCameraOn ? '0 0 8px #22c55e' : 'none',
                }}
              />
              <span style={{ fontSize: '13px', fontWeight: 500, color: '#475569' }}>
                {isCameraOn ? 'Live Camera Feed Active' : isCameraStarting ? 'Starting camera...' : 'Camera Inactive'}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
              {cameras.length > 0 && (
                <select
                  value={selectedDeviceId}
                  onChange={(e) => {
                    setSelectedDeviceId(e.target.value);
                    if (isCameraOn) startCamera(e.target.value);
                  }}
                  disabled={isCameraStarting || phase === 'countdown' || phase === 'recording' || phase === 'submitting'}
                  title="Switch between built-in webcam, external USB, or phone camera"
                  style={{
                    padding: '5px 8px',
                    borderRadius: 6,
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    background: '#fff',
                    maxWidth: 190,
                  }}
                >
                  {cameras.map((cam, idx) => (
                    <option key={cam.deviceId} value={cam.deviceId}>
                      {cam.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              )}
              {!isCameraOn ? (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => startCamera()}
                  disabled={isCameraStarting || phase === 'countdown' || phase === 'recording' || phase === 'submitting'}
                >
                  {isCameraStarting ? 'Starting camera...' : '▶ Start camera'}
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="danger"
                  onClick={stopCamera}
                  disabled={phase === 'countdown' || phase === 'recording' || phase === 'submitting'}
                >
                  ⏹ Stop camera
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Real-Time TVET Assessment HUD */}
        <div className="skillcam-hud-column">
          {/* Target & Task Spec Card */}
          <div className="skillcam-spec-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--color-primary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                {isSopMode ? '🔄 Sequential SOP Workflow' : '🎯 Single Action Holding'}
              </div>
              <span className="badge" style={{ fontSize: '11px', background: isSopMode ? '#eff6ff' : '#f1f5f9', color: isSopMode ? '#1d4ed8' : '#334155' }}>
                {isSopMode ? `${sopSteps.length} Steps Sequence` : 'Holding Stability'}
              </span>
            </div>
            <div style={{ fontSize: '15px', fontWeight: 600, color: '#0f172a', marginTop: 4 }}>
              {assessment.instruction}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 8, fontSize: '12.5px', color: '#64748b' }}>
              <span>
                {isSopMode ? 'Current Step: ' : 'Target Action: '}
                <strong style={{ color: '#0f172a' }}>
                  {isSopMode && currentSopStep < sopSteps.length
                    ? `Step ${currentSopStep + 1}/${sopSteps.length}: ${sopSteps[currentSopStep]}`
                    : (assessment.target_label || assessment.ai_model?.target_label || 'Standard')}
                </strong>
              </span>
              <span>•</span>
              <span>Duration: <strong style={{ color: '#0f172a' }}>{assessment.duration_seconds}s</strong></span>
              <span>•</span>
              <span>Pass Score: <strong style={{ color: '#0f172a' }}>{assessment.pass_threshold}%</strong></span>
            </div>

            {Array.isArray(assessment.scoring_rubrics) && assessment.scoring_rubrics.length > 0 && (
              <div style={{ marginTop: 8, padding: '6px 10px', background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '11.5px', color: '#475569' }}>
                ✨ <strong>AI Inspection Standards:</strong> {assessment.scoring_rubrics.map((r) => `${r.title} (${r.weight}%)`).join(' • ')}
              </div>
            )}
          </div>

          {/* Real-Time Target Confidence Meter */}
          <div className="skillcam-meter-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                {isSopMode && currentSopStep < sopSteps.length
                  ? `Active Step (${currentSopStep + 1}/${sopSteps.length}): ${sopSteps[currentSopStep]}`
                  : 'Target Confidence'}
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {liveDetectedLabel && (
                  <span className="badge" style={{ fontSize: '11px', background: '#f1f5f9', color: '#334155' }}>
                    Class: {liveDetectedLabel}
                  </span>
                )}
                <span
                  style={{
                    fontSize: '22px',
                    fontWeight: 700,
                    color: isHighConfidence ? '#16a34a' : isMedConfidence ? '#d97706' : '#dc2626',
                  }}
                >
                  {liveConfidence.toFixed(1)}%
                </span>
              </div>
            </div>

            <div className="skillcam-progress-track">
              <div
                className="skillcam-progress-fill"
                style={{
                  width: `${Math.min(100, liveConfidence)}%`,
                  background: isHighConfidence
                    ? 'linear-gradient(90deg, #22c55e, #16a34a)'
                    : isMedConfidence
                    ? 'linear-gradient(90deg, #f59e0b, #d97706)'
                    : 'linear-gradient(90deg, #ef4444, #dc2626)',
                }}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#94a3b8', marginTop: 4 }}>
              <span>0%</span>
              <span style={{ color: '#64748b' }}>Pass Benchmark: {framePassConfidence}%</span>
              <span>100%</span>
            </div>
          </div>

          {/* Phase 1 SOP Sequence State Machine */}
          {sopSteps.length > 0 && (
            <div className="skillcam-sop-card">
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#334155', marginBottom: 6 }}>
                Required SOP Sequence (State Machine):
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {sopSteps.map((step, idx) => {
                  const isDone = completedSopSteps.includes(idx);
                  const isCurrent = currentSopStep === idx;
                  return (
                    <span
                      key={idx}
                      className={`badge ${isDone ? 'badge-green' : isCurrent ? 'badge-blue' : 'badge-gray'}`}
                      style={{ fontSize: '11.5px', padding: '4px 8px' }}
                    >
                      {isDone ? '✓ ' : `${idx + 1}. `}{step}
                    </span>
                  );
                })}
              </div>
              {sopViolation && (
                <div style={{ color: 'var(--color-danger)', fontSize: '12px', fontWeight: 600, marginTop: 6 }}>
                  ⚠ {sopViolation}
                </div>
              )}
            </div>
          )}

          {/* Recording Timer Meter */}
          {phase === 'recording' && (
            <div className="skillcam-recording-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 600 }}>
                <span>Recording in progress...</span>
                <span>{remaining}s left (Frames: {frameCount})</span>
              </div>
              <div className="skillcam-progress-track" style={{ marginTop: 6 }}>
                <div
                  className="skillcam-progress-fill"
                  style={{ width: `${timeProgress}%`, background: '#2563eb' }}
                />
              </div>
            </div>
          )}

          {phase === 'ready' && !cachedPayload && (
            <div style={{ fontSize: '13px', color: '#64748b', lineHeight: 1.5 }}>
              Position yourself in front of the camera, ensure good lighting, and click <strong>&quot;Start Assessment&quot;</strong>.
              A 3-second countdown will start before the official recording begins.
            </div>
          )}

          {/* Offline Backup & Network Failure Recovery */}
          {submitError && cachedPayload && phase !== 'recording' && (
            <div style={{
              padding: '12px 14px',
              background: '#fef2f2',
              border: '1px solid #fecdd3',
              borderRadius: 8,
              fontSize: '13px',
            }}>
              <div style={{
                color: '#991b1b',
                fontWeight: 600,
                marginBottom: 8,
              }}>
                ⚠ Submission error: {submitError}
              </div>
              <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={retrySubmit}
                  disabled={phase === 'submitting'}
                  style={{ background: '#2563eb', fontWeight: 600 }}
                >
                  🔄 Retry Submission
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={discardBackup}
                  disabled={phase === 'submitting'}
                >
                  Discard & Re-take
                </Button>
              </div>
            </div>
          )}

          {submitError && !cachedPayload && <Alert>{submitError}</Alert>}

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
            {phase === 'recording' ? (
              <Button
                variant="primary"
                size="lg"
                onClick={handleEarlyFinish}
                style={{
                  flex: 2,
                  justifyContent: 'center',
                  background: 'linear-gradient(135deg, #16a34a, #15803d)',
                  borderColor: '#15803d',
                  color: '#ffffff',
                  fontWeight: 700,
                  boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)',
                }}
              >
                ✓ I&apos;ve Finished — Submit Now
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                onClick={startRecording}
                disabled={phase !== 'ready' || !isCameraOn}
                style={{ flex: 2, justifyContent: 'center' }}
              >
                ▶ Start Assessment
              </Button>
            )}
            <Button
              size="lg"
              onClick={onCancel}
              disabled={phase === 'submitting'}
              style={{ flex: 1, justifyContent: 'center' }}
            >
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}
