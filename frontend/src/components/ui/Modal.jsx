import Button from './Button';

export default function Modal({
  title,
  children,
  onClose,
  onConfirm,
  confirmText = 'Confirm',
  confirmVariant = 'primary',
  busy = false,
  size = 'md',
  actions,
}) {
  const sizeClass = size === 'lg' ? ' modal-lg' : size === 'xl' ? ' modal-xl' : size === 'sm' ? ' modal-sm' : '';
  return (
    <div className="modal-overlay">
      <div className={`modal${sizeClass}`}>
        <h2>{title}</h2>
        <div className="modal-body">{children}</div>
        <div className="modal-actions">
          {actions || (
            <>
              {onClose && (
                <Button onClick={onClose} disabled={busy}>
                  {onConfirm ? 'Cancel' : 'Close'}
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
      </div>
    </div>
  );
}