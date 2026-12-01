import { useEffect, useState } from 'react';

export default function DelayedRouteFallback({ delay = 150 }) {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), delay);
    return () => window.clearTimeout(timer);
  }, [delay]);

  if (!visible) return null;
  return (
    <div role="status" aria-label="Loading page" style={{ padding: 24 }}>
      <div style={{ height: 28, width: '42%', marginBottom: 20, borderRadius: 6, background: '#f1f5f9' }} />
      <div style={{ height: 120, marginBottom: 16, borderRadius: 10, background: '#f1f5f9' }} />
      <div style={{ height: 220, borderRadius: 10, background: '#f1f5f9' }} />
    </div>
  );
}
