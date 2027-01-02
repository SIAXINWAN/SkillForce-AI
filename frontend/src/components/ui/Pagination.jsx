import Button from './Button';

export default function Pagination({ pagination, onPageChange, label = 'records' }) {
  if (!pagination) return null;

  const { current_page, last_page, total } = pagination;

  return (
    <div className="pagination">
      <span className="text-muted">Showing {pagination.from ?? (total ? (current_page - 1) * pagination.per_page + 1 : 0)}–{pagination.to ?? Math.min(current_page * pagination.per_page, total)} of {total} {label}</span>
      {last_page > 1 && <div className="pagination-controls">
        <Button size="sm" disabled={current_page <= 1} onClick={() => onPageChange(current_page - 1)}>
          Previous
        </Button>
        <Button size="sm" disabled={current_page >= last_page} onClick={() => onPageChange(current_page + 1)}>
          Next
        </Button>
      </div>}
    </div>
  );
}
