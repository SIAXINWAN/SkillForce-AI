import Button from './Button';
import Card from './Card';

export default function DetailPageShell({ isLoading = false, isError = false, error, onRetry, children }) {
  if (isLoading) {
    return (
      <div role="status" aria-label="Loading details" style={{ maxWidth: 900, margin: '24px auto', padding: 16 }}>
        <div style={{ height: 28, width: '38%', marginBottom: 18, borderRadius: 6, background: '#e8edf2' }} />
        <div style={{ height: 110, marginBottom: 14, borderRadius: 8, background: '#f1f4f7' }} />
        <div style={{ height: 180, borderRadius: 8, background: '#f1f4f7' }} />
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
