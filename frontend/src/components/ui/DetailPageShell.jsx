import Button from './Button';
import Card from './Card';

export default function DetailPageShell({
  isLoading = false,
  isError = false,
  error,
  onRetry,
  loadingMessage = 'Loading details...',
  children,
}) {
  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        style={{
          minHeight: 180,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
          color: '#475569',
        }}
      >
        <span className="inline-loading-spinner" aria-hidden="true" />
        <span>{loadingMessage}</span>
      </div>
    );
  }

  if (isError) {
    const reason = typeof error === 'string' ? error : error?.message || 'Something went wrong while loading this page.';
    return (
      <Card>
        <div role="alert" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', padding: 8 }}>
          <div>
            <strong>Unable to load details</strong>
            <p style={{ margin: '6px 0 0', color: '#64748b' }}>{reason}</p>
          </div>
          {onRetry && <Button variant="secondary" onClick={() => onRetry()}>Retry</Button>}
        </div>
      </Card>
    );
  }

  return children;
}
