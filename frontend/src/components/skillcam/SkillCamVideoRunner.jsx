import { useEffect, useRef, useState } from 'react';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { listVideoInputs, waitForCameraFrame } from '../../utils/cameraDevices';
import { Alert, Button, Card } from '../ui';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function friendlyError(err) {
  if (err?.name === 'NotAllowedError') {
    return 'Camera permission was denied. Allow camera access in your browser and try again.';
  }
  if (err?.name === 'NotFoundError') return 'No camera was found on this device.';
  if (err?.name === 'NotReadableError') return 'The camera is being used by another application.';
  return err?.message || 'Failed to start SkillCam Video Recorder.';
}

function getSupportedMimeType() {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function getVideoExtension(mimeType) {
  const normalizedType = mimeType?.split(';')[0].toLowerCase();
  if (normalizedType === 'video/mp4') return 'mp4';
  if (normalizedType === 'video/quicktime') return 'mov';
  if (normalizedType === 'video/x-matroska') return 'mkv';
  return 'webm';
}

export default function SkillCamVideoRunner({
  applicationId,
  assessment,
  onCompleted,
  onCancel,
}) {
  const cameraSupported = Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== 'undefined';

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const cameraStartingRef = useRef(false);
  const cameraRequestIdRef = useRef(0);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const mountedRef = useRef(false);
  const timerIntervalRef = useRef(null);
  const autoStopTimerRef = useRef(null);
  const snapshotIntervalRef = useRef(null);
  const thumbnailRef = useRef(null);
  const snapshotsRef = useRef([]);

  const sopSteps = Array.isArray(assessment.sop_sequence) ? assessment.sop_sequence : [];
  const isSopMode = assessment.assessment_type === 'sop_sequence' || sopSteps.length > 0;

  const [isCameraOn, setIsCameraOn] = useState(false);
  const [isCameraStarting, setIsCameraStarting] = useState(false);
  // phase: loading | ready | countdown | recording | submitting
  const [phase, setPhase] = useState('loading');
  const [fatalError, setFatalError] = useState(
    cameraSupported
      ? ''
      : 'Video recording is not supported in this browser. Please use Chrome or Edge on http://localhost:5173 (or HTTPS).'
  );
  const [submitError, setSubmitError] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [remaining, setRemaining] = useState(assessment.duration_seconds);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [cameras, setCameras] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [inputMode, setInputMode] = useState('camera'); // 'camera' | 'upload'
  const [uploadedFile, setUploadedFile] = useState(null);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState('');

  const captureThumbnail = (videoEl) => {
    try {
      if (!videoEl || videoEl.readyState < 2) return null;
      const width = Math.min(640, videoEl.videoWidth || 640);
      const height = Math.round((width * (videoEl.videoHeight || 480)) / (videoEl.videoWidth || 640));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(videoEl, 0, 0, width, height);
      return canvas.toDataURL('image/jpeg', 0.75);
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
              width: { ideal: 640 },
              height: { ideal: 480 },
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
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsCameraOn(false);
  };

  useEffect(() => {
    if (!cameraSupported) return undefined;
    mountedRef.current = true;
    let cancelled = false;

    const init = async () => {
      const ok = await startCamera();
      if (cancelled || !ok) return;
      setPhase('ready');
    };

    init();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      clearInterval(timerIntervalRef.current);
      clearInterval(snapshotIntervalRef.current);
      clearTimeout(autoStopTimerRef.current);
      stopCamera();
    };
  }, [assessment, cameraSupported]);

  const uploadVideoBlob = async (blob) => {
    setPhase('submitting');
    setSubmitError('');

    const formData = new FormData();
    formData.append('assessment_module_id', String(assessment.id));
    const filename = blob.name || `skillcam_${assessment.id}.${getVideoExtension(blob.type)}`;
    formData.append('video', blob, filename);
    const captured = snapshotsRef.current;
    const fallbackThumb = thumbnailRef.current || (captured.length > 0 ? captured[Math.floor(captured.length / 2)].image : null);
    if (fallbackThumb) {
      formData.append('evidence_image', fallbackThumb);
    }
    if (captured.length > 0) {
      formData.append('video_snapshots', JSON.stringify(captured));
    }

    try {
      const res = await client.post(
        `/student/applications/${applicationId}/assessment-results`,
        formData,
        {
          headers: { 'Content-Type': 'multipart/form-data' },
          timeout: 90000,
        }
      );
      setRecordedBlob(null);
      onCompleted(res.data.data);
    } catch (err) {
      if (!mountedRef.current) return;
      setSubmitError(parseApiError(err).message || 'Failed to upload video demonstration.');
      setPhase('ready');
    }
  };

  const finishRecording = () => {
    clearInterval(timerIntervalRef.current);
    clearInterval(snapshotIntervalRef.current);
    clearTimeout(autoStopTimerRef.current);
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop();
    }
  };

  const startRecording = async () => {
    setSubmitError('');
    setRecordedBlob(null);
    thumbnailRef.current = null;
    snapshotsRef.current = [];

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

    chunksRef.current = [];
    const mimeType = getSupportedMimeType();
    const options = mimeType ? { mimeType, videoBitsPerSecond: 900000 } : { videoBitsPerSecond: 900000 };

    try {
      const recorder = new MediaRecorder(streamRef.current, options);
      recorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        if (!mountedRef.current) return;
        const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
        if (blob.size < 1024) {
          setSubmitError('Recorded video was too short or empty. Please try again.');
          setPhase('ready');
          return;
        }
        setRecordedBlob(blob);
        uploadVideoBlob(blob);
      };

      recorder.start(500);
      setRemaining(assessment.duration_seconds);
      setPhase('recording');

      const startedAt = Date.now();
      const durationMs = assessment.duration_seconds * 1000;

      // Capture timestamped snapshots throughout recording so Gemini can pick the exact proof moment
      const captureTimestampedFrame = () => {
        if (!mountedRef.current || !videoRef.current || snapshotsRef.current.length >= 12) return;
        const dataUrl = captureThumbnail(videoRef.current);
        if (dataUrl) {
          const timeSec = Number(((Date.now() - startedAt) / 1000).toFixed(1));
          snapshotsRef.current.push({ time_sec: timeSec, image: dataUrl });
          if (!thumbnailRef.current) {
            thumbnailRef.current = dataUrl;
          }
        }
      };

      setTimeout(captureTimestampedFrame, 500);
      snapshotIntervalRef.current = setInterval(captureTimestampedFrame, 1000);

      timerIntervalRef.current = setInterval(() => {
        const elapsed = Date.now() - startedAt;
        const left = Math.max(0, Math.ceil((durationMs - elapsed) / 1000));
        setRemaining(left);
      }, 250);

      autoStopTimerRef.current = setTimeout(() => {
        finishRecording();
      }, durationMs);
    } catch (err) {
      setSubmitError(friendlyError(err));
      setPhase('ready');
    }
  };

  const timeProgress =
    phase === 'recording'
      ? ((assessment.duration_seconds - remaining) / assessment.duration_seconds) * 100
      : 0;

  return (
    <Card>
      {fatalError && <Alert>{fatalError}</Alert>}

      <div className="skillcam-layout">
        {/* LEFT COLUMN: Camera Stage */}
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
                  Camera Inactive
                </div>
                <div style={{ fontSize: '13px', color: '#94a3b8' }}>
                  Click &quot;Start camera&quot; below to enable video recording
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
                  <span>Initializing SkillCam Video Recorder...</span>
                </div>
              </div>
            )}

            {phase === 'recording' && (
              <div className="skillcam-recording-badge">
                <span className="skillcam-rec-dot" /> REC VIDEO · {remaining}s left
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
                <div style={{ fontSize: '32px' }}>🎬</div>
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#f8fafc' }}>
                  Uploading Video for Gemini AI Analysis...
                </div>
                <div style={{ fontSize: '13px', color: '#93c5fd', maxWidth: 360, lineHeight: 1.5 }}>
                  Our Multimodal AI is watching your demonstration timeline, transcribing actions into sentences, and scoring against company standards.
                </div>
              </div>
            )}
          </div>

          {/* Camera / Upload Mode Switcher */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', background: '#f1f5f9', padding: 3, borderRadius: 8, gap: 4 }}>
              <button
                type="button"
                onClick={() => {
                  setInputMode('camera');
                  if (!isCameraOn) startCamera();
                }}
                disabled={isCameraStarting || phase === 'recording' || phase === 'submitting'}
                style={{
                  border: 'none',
                  borderRadius: 6,
                  padding: '6px 12px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: inputMode === 'camera' ? '#ffffff' : 'transparent',
                  color: inputMode === 'camera' ? '#0f172a' : '#64748b',
                  boxShadow: inputMode === 'camera' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                🎥 Record Live Camera
              </button>
              <button
                type="button"
                onClick={() => {
                  setInputMode('upload');
                  stopCamera();
                }}
                disabled={isCameraStarting || phase === 'recording' || phase === 'submitting'}
                style={{
                  border: 'none',
                  borderRadius: 6,
                  padding: '6px 12px',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  background: inputMode === 'upload' ? '#ffffff' : 'transparent',
                  color: inputMode === 'upload' ? '#0f172a' : '#64748b',
                  boxShadow: inputMode === 'upload' ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                }}
              >
                📁 Upload Video File
              </button>
            </div>

            {inputMode === 'camera' && cameras.length > 0 && (
              <select
                value={selectedDeviceId}
                onChange={(e) => {
                  setSelectedDeviceId(e.target.value);
                  if (isCameraOn) startCamera(e.target.value);
                }}
                disabled={isCameraStarting || phase === 'recording' || phase === 'submitting'}
                title="Switch between built-in webcam, external USB, or phone camera"
                style={{
                  padding: '5px 10px',
                  borderRadius: 6,
                  border: '1px solid #cbd5e1',
                  fontSize: '12px',
                  background: '#fff',
                  maxWidth: 230,
                }}
              >
                {cameras.map((cam, idx) => (
                  <option key={cam.deviceId} value={cam.deviceId}>
                    {cam.label || `Camera ${idx + 1}`}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div style={{ fontSize: '12px', color: '#64748b', marginBottom: 8 }}>
            💡 Using a phone or external camera? Select it in the camera dropdown (via USB, Camo, DroidCam, or Continuity Camera), or record on your phone and switch to <strong>Upload Video File</strong>.
          </div>

          {/* Camera Toolbar */}
          {inputMode === 'camera' ? (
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
                  {isCameraOn ? 'HD Video Camera Ready' : isCameraStarting ? 'Starting camera...' : 'Camera Inactive'}
                </span>
              </div>

              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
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
          ) : (
            <div style={{ marginTop: 8, padding: 14, borderRadius: 10, background: '#f8fafc', border: '1px dashed #cbd5e1' }}>
              <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: '#0f172a', marginBottom: 8 }}>
                Upload Pre-Recorded Video (MP4 / WebM / MOV, max 25 MB)
              </label>
              <input
                type="file"
                accept="video/mp4,video/webm,video/quicktime,.mp4,.webm,.mov"
                disabled={phase === 'submitting'}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  if (file.size > 25 * 1024 * 1024) {
                    setSubmitError('Video file exceeds 25 MB limit.');
                    return;
                  }
                  setSubmitError('');
                  setUploadedFile(file);
                  if (uploadedPreviewUrl) URL.revokeObjectURL(uploadedPreviewUrl);
                  setUploadedPreviewUrl(URL.createObjectURL(file));
                }}
              />
              {uploadedPreviewUrl && (
                <div style={{ marginTop: 12 }}>
                  <video
                    src={uploadedPreviewUrl}
                    controls
                    style={{ width: '100%', maxHeight: 260, borderRadius: 8, background: '#0f172a' }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 10 }}>
                    <Button
                      variant="primary"
                      disabled={phase === 'submitting' || !uploadedFile}
                      onClick={async () => {
                        if (!uploadedFile) return;
                        snapshotsRef.current = [];
                        thumbnailRef.current = null;
                        // Extract up to 6 timestamped frames from the uploaded video for AI-Selected Proof
                        try {
                          const tempVideo = document.createElement('video');
                          tempVideo.src = uploadedPreviewUrl;
                          tempVideo.muted = true;
                          tempVideo.playsInline = true;
                          await new Promise((res) => { tempVideo.onloadedmetadata = res; tempVideo.onerror = res; });
                          const dur = Number.isFinite(tempVideo.duration) && tempVideo.duration > 0 ? tempVideo.duration : 5;
                          const sampleCount = Math.min(6, Math.max(2, Math.floor(dur)));
                          for (let i = 0; i < sampleCount; i++) {
                            const t = Number(((dur * (i + 0.5)) / sampleCount).toFixed(1));
                            tempVideo.currentTime = t;
                            await new Promise((res) => { tempVideo.onseeked = res; setTimeout(res, 600); });
                            const frame = captureThumbnail(tempVideo);
                            if (frame) {
                              snapshotsRef.current.push({ time_sec: t, image: frame });
                              if (!thumbnailRef.current) thumbnailRef.current = frame;
                            }
                          }
                        } catch {
                          // still upload video even if browser cannot seek codec
                        }
                        uploadVideoBlob(uploadedFile);
                      }}
                    >
                      {phase === 'submitting' ? 'Uploading...' : 'Submit Uploaded Video →'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* RIGHT COLUMN: Video VLM Instructions & Standards HUD */}
        <div className="skillcam-hud-column">
          <div className="skillcam-spec-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
              <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#7c3aed', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                🎬 AI Continuous Video Assessment
              </div>
              <span className="badge" style={{ fontSize: '11px', background: '#f5f3ff', color: '#6d28d9', border: '1px solid #ddd6fe' }}>
                Gemini VLM · Temporal Action Audit
              </span>
            </div>

            <div style={{ fontSize: '15px', fontWeight: 600, color: '#0f172a', marginTop: 6 }}>
              {assessment.instruction}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginTop: 8, fontSize: '12.5px', color: '#64748b' }}>
              <span>Mode: <strong style={{ color: '#0f172a' }}>{isSopMode ? 'Sequential SOP' : 'Practical Demo'}</strong></span>
              <span>•</span>
              <span>Max Duration: <strong style={{ color: '#0f172a' }}>{assessment.duration_seconds}s</strong></span>
              <span>•</span>
              <span>Pass Score: <strong style={{ color: '#0f172a' }}>{assessment.pass_threshold}%</strong></span>
            </div>

            {Array.isArray(assessment.scoring_rubrics) && assessment.scoring_rubrics.length > 0 && (
              <div style={{ marginTop: 10, padding: '8px 10px', background: '#f8fafc', borderRadius: 6, border: '1px solid #e2e8f0', fontSize: '12px', color: '#334155' }}>
                <div style={{ fontWeight: 700, marginBottom: 4 }}>✨ AI Grading Criteria:</div>
                {assessment.scoring_rubrics.map((r, i) => (
                  <div key={i} style={{ marginTop: 2 }}>
                    • <strong>{r.title} ({r.weight}%)</strong>: {r.criteria}
                  </div>
                ))}
              </div>
            )}
          </div>

          {sopSteps.length > 0 && (
            <div className="skillcam-sop-card">
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#1e293b', marginBottom: 8 }}>
                📋 Required SOP Steps (Perform in Order):
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {sopSteps.map((step, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      padding: '6px 10px',
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      borderRadius: 6,
                      fontSize: '12.5px',
                      color: '#334155',
                    }}
                  >
                    <span className="badge badge-blue" style={{ fontSize: '11px', minWidth: 24, textAlign: 'center' }}>
                      {idx + 1}
                    </span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {phase === 'recording' && (
            <div className="skillcam-recording-panel">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 600 }}>
                <span>Recording continuous video...</span>
                <span>{remaining}s remaining</span>
              </div>
              <div className="skillcam-progress-track" style={{ marginTop: 6 }}>
                <div
                  className="skillcam-progress-fill"
                  style={{ width: `${timeProgress}%`, background: '#7c3aed' }}
                />
              </div>
            </div>
          )}

          {phase === 'ready' && !submitError && (
            <div style={{ fontSize: '13px', color: '#64748b', lineHeight: 1.5, padding: '8px 12px', background: '#f5f3ff', borderRadius: 8, border: '1px solid #ede9fe' }}>
              <strong>How this works:</strong> Click <strong>&quot;Start Video Assessment&quot;</strong>, perform the full task clearly in front of the camera, and click finish when done. Gemini AI will analyze your video timeline sentence-by-sentence.
            </div>
          )}

          {submitError && (
            <Alert>
              {submitError}
              {recordedBlob && (
                <div style={{ marginTop: 8 }}>
                  <Button size="sm" variant="primary" onClick={() => uploadVideoBlob(recordedBlob)}>
                    🔄 Retry Video Upload
                  </Button>
                </div>
              )}
            </Alert>
          )}

          <div style={{ display: 'flex', gap: 12, marginTop: 4 }}>
            {phase === 'recording' ? (
              <Button
                variant="primary"
                size="lg"
                onClick={finishRecording}
                style={{
                  flex: 2,
                  justifyContent: 'center',
                  background: 'linear-gradient(135deg, #16a34a, #15803d)',
                  borderColor: '#15803d',
                  color: '#ffffff',
                  fontWeight: 700,
                }}
              >
                ✓ I&apos;ve Finished — Submit Video
              </Button>
            ) : (
              <Button
                variant="primary"
                size="lg"
                onClick={startRecording}
                disabled={phase !== 'ready' || !isCameraOn}
                style={{ flex: 2, justifyContent: 'center' }}
              >
                🎬 Start Video Assessment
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
