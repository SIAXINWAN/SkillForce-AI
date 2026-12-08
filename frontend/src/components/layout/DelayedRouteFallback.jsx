import { useEffect, useState } from 'react';

export default function DelayedRouteFallback({ delay = 150 }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);

  if (!visible) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: 220,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        color: '#475569',
      }}
    >
      <span className="inline-loading-spinner" aria-hidden="true" />
      <span>Loading page...</span>
    </div>
  );
}
