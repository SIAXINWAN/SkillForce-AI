const VIRTUAL_CAMERA_NAME = /iriun|obs.*camera|virtual|droidcam|nvidia broadcast|manycam|snap camera|xsplit/i;
const BUILT_IN_CAMERA_NAME = /integrated|built[\s-]?in|internal/i;

export function rankCameraDevices(devices) {
  return [...devices].sort((left, right) => {
    const rank = (device) => {
      if (VIRTUAL_CAMERA_NAME.test(device.label || '')) return 2;
      if (BUILT_IN_CAMERA_NAME.test(device.label || '')) return 0;
      return 1;
    };

    return rank(left) - rank(right);
  });
}

export async function listVideoInputs() {
  if (!navigator.mediaDevices?.enumerateDevices) return [];
  const devices = await navigator.mediaDevices.enumerateDevices();
  return rankCameraDevices(devices.filter((device) => device.kind === 'videoinput'));
}

export async function waitForCameraFrame(video, stream, timeoutMs = 1600) {
  const deadline = Date.now() + timeoutMs;
  const hasLiveFrame = () => (
    video.readyState >= 2
    && video.videoWidth > 0
    && stream.getVideoTracks().some((track) => track.readyState === 'live' && !track.muted)
  );

  while (Date.now() < deadline) {
    if (hasLiveFrame()) return;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  throw new Error('The selected camera did not provide a live video feed. Choose another camera.');
}
