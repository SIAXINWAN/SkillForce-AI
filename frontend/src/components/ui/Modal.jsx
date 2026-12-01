import { useEffect } from 'react';
import Button from './Button';

export default function Modal({
  title,
  children,
  onClose,
  onConfirm,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  confirmVariant = 'primary',
  busy = false,
  size = 'md',
  actions,
}) {
  const sizeClass = size === 'lg' ? ' modal-lg' : size === 'xl' ? ' modal-xl' : size === 'sm' ? ' modal-sm' : '';
  const isReadOnlyModal = !actions && (!onConfirm || confirmText === 'Close' || confirmText === 'Done');

  useEffect(() => {
    if (!onClose) return undefined;
    const onKeyDown = (event) => {
      if (event.key === 'Escape' && !busy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, busy]);

  return (
    <div className="modal-overlay">
      <div className={`modal${sizeClass}`} role="dialog" aria-modal="true">
        <div className="modal-header">
          <h2>{title}</h2>
          {onClose && (
            <button
              type="button"
              className="modal-close-btn"
              onClick={onClose}
              disabled={busy}
              aria-label="Close"
              title="Close"
            >
              ×
            </button>
          )}
        </div>
        <div className="modal-body">{children}</div>
        {!isReadOnlyModal && (
          <div className="modal-actions">
            {actions || (
              <>
                {onClose && (
                  <Button onClick={onClose} disabled={busy}>
                    {cancelText}
                  </Button>
                )}
                {onConfirm && (
                  <Button variant={confirmVariant} onClick={onConfirm} disabled={busy}>
                    {busy ? 'Working...' : confirmText}
                  </Button>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
