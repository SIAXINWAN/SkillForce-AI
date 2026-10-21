import { useEffect, useRef, useState } from 'react';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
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
  const modelRef = useRef(null);
  const targetIndexRef = useRef(-1);
  const busyRef = useRef(false);
  const recordingRef = useRef(false);
  const recordStartRef = useRef(0);
  const framesRef = useRef([]);
  const submitTimerRef = useRef(null);
  const mountedRef = useRef(false);

  // phase: loading | ready | countdown | recording | submitting
  const [phase, setPhase] = useState('loading');
  const [fatalError, setFatalError] = useState(
    cameraSupported
      ? ''
      : 'Camera is not available. Open the system at http://localhost:5173 (or HTTPS) in a browser that supports the camera.'
  );
  const [submitError, setSubmitError] = useState('');
  const [liveConfidence, setLiveConfidence] = useState(0);
  const [countdown, setCountdown] = useState(0);
  const [remaining, setRemaining] = useState(assessment.duration_seconds);
  const [frameCount, setFrameCount] = useState(0);

  // Start the camera, load the model, then analyse a frame every SAMPLE_INTERVAL_MS
  useEffect(() => {
    if (!cameraSupported) return undefined;

    mountedRef.current = true;
    let cancelled = false;
    let stream = null;
    let timer = null;
    const durationMs = assessment.duration_seconds * 1000;

    const tick = async () => {
      const video = videoRef.current;
      const loaded = modelRef.current;
      if (busyRef.current || !video || !loaded || video.readyState < 2) return;

      busyRef.current = true;
      try {
        const probs = await predictFrame(loaded, video);
        const confidence = probs[targetIndexRef.current] * 100;
        setLiveConfidence(confidence);

        if (recordingRef.current) {
          framesRef.current.push(confidence);
          setFrameCount(framesRef.current.length);
          const left = durationMs - (performance.now() - recordStartRef.current);
          setRemaining(Math.max(0, Math.ceil(left / 1000)));
        }
      } catch (err) {
        console.error('SkillCam frame analysis failed', err);
      } finally {
        busyRef.current = false;
      }
    };

    const init = async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        videoRef.current.srcObject = stream;
        await videoRef.current.play();

        const loaded = await loadSkillCamModel(
          assessment.ai_model.model_url,
          assessment.ai_model.metadata_url
        );
        if (cancelled) return;

        const index = loaded.labels.indexOf(assessment.ai_model.target_label);
        if (index === -1) {
          throw new Error('The target label was not found in the AI model. Please contact the administrator.');
        }

        modelRef.current = loaded;
        targetIndexRef.current = index;
        setPhase('ready');
        timer = setInterval(tick, SAMPLE_INTERVAL_MS);
      } catch (err) {
        if (cancelled) return;
        stream?.getTracks().forEach((t) => t.stop());
        setFatalError(friendlyError(err));
      }
    };

    init();

    // Always release the camera when leaving the page
    return () => {
      cancelled = true;
      mountedRef.current = false;
      recordingRef.current = false;
      clearInterval(timer);
      clearTimeout(submitTimerRef.current);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, [assessment, cameraSupported]);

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

    setPhase('submitting');
    try {
      const res = await client.post(`/student/applications/${applicationId}/assessment-results`, {
        assessment_module_id: assessment.id,
        frame_confidences: frames,
      });
      onCompleted(res.data.data);
    } catch (err) {
      if (!mountedRef.current) return;
      setSubmitError(parseApiError(err).message);
      setPhase('ready');
    }
  };

  const startRecording = async () => {
    setSubmitError('');

    for (let n = 3; n >= 1; n -= 1) {
      setPhase('countdown');
      setCountdown(n);
      await sleep(1000);
      if (!mountedRef.current) return;
    }

    framesRef.current = [];
    setFrameCount(0);
    setRemaining(assessment.duration_seconds);
    recordStartRef.current = performance.now();
    recordingRef.current = true;
    setPhase('recording');
    submitTimerRef.current = setTimeout(submit, assessment.duration_seconds * 1000);
  };

  const meterClass = 'meter-bar' + (liveConfidence >= framePassConfidence ? ' ok' : '');
  const timeProgress =
    phase === 'recording'
      ? ((assessment.duration_seconds - remaining) / assessment.duration_seconds) * 100
      : 0;

  return (
    <Card title={assessment.name}>
      <Alert>{fatalError}</Alert>

      <div className="skillcam">
        <div className="skillcam-video">
          <video ref={videoRef} muted playsInline />
          {phase === 'countdown' && <div className="skillcam-overlay">{countdown}</div>}
          {phase === 'loading' && !fatalError && (
            <div className="skillcam-overlay small">Starting camera and loading AI model...</div>
          )}
          {phase === 'submitting' && <div className="skillcam-overlay small">Submitting...</div>}
        </div>

        <div className="skillcam-panel">
          <p>
            <strong>Task:</strong> {assessment.instruction}
          </p>
          <p className="text-muted">
            Target: {assessment.ai_model.target_label} | Duration: {assessment.duration_seconds}s | Pass score:{' '}
            {assessment.pass_threshold}%
          </p>

          <div>
            Live confidence: <strong>{liveConfidence.toFixed(1)}%</strong>
          </div>
          <div className="meter">
            <div className={meterClass} style={{ width: `${Math.min(100, liveConfidence)}%` }} />
          </div>

          {phase === 'recording' && (
            <>
              <div>
                Recording... <strong>{remaining}s</strong> left (frames: {frameCount})
              </div>
              <div className="meter">
                <div className="meter-bar" style={{ width: `${timeProgress}%` }} />
              </div>
            </>
          )}

          {phase === 'ready' && (
            <p className="text-muted">
              Position yourself in the frame, then press Start. A 3-second countdown begins, then perform the
              task for {assessment.duration_seconds} seconds.
            </p>
          )}

          <Alert>{submitError}</Alert>

          <div style={{ display: 'flex', gap: 8 }}>
            <Button variant="primary" onClick={startRecording} disabled={phase !== 'ready'}>
              Start Assessment
            </Button>
            <Button onClick={onCancel} disabled={phase === 'submitting'}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}