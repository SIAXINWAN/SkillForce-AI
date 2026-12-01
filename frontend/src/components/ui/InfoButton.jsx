import { useEffect, useRef, useState } from 'react';

export default function InfoButton({ title = 'Info', children, label = '' }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const handleClickOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [open]);

  return (
    <span className="info-btn-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`info-btn-trigger${open ? ' active' : ''}`}
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={title}
        title={title}
      >
        <span className="info-btn-icon" aria-hidden="true">i</span>
        {label && <span className="info-btn-label">{label}</span>}
      </button>

      {open && (
        <div className="info-popover" role="dialog" aria-label={title}>
          <div className="info-popover-header">
            <strong>{title}</strong>
            <button
              type="button"
              className="info-popover-close"
              onClick={() => setOpen(false)}
              aria-label="Close"
            >
              ×
            </button>
          </div>
          <div className="info-popover-body">{children}</div>
        </div>
      )}
    </span>
  );
}
