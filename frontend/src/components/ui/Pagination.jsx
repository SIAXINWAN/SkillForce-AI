import Button from './Button';

export default function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.last_page <= 1) return null;

  const { current_page, last_page, total } = pagination;

  return (
    <div className="pagination">
      <span className="text-muted">{total} records</span>
      <div>
        <Button size="sm" disabled={current_page <= 1} onClick={() => onPageChange(current_page - 1)}>
          Previous
        </Button>
        <span style={{ margin: '0 12px' }}>Page {current_page} of {last_page}</span>
        <Button size="sm" disabled={current_page >= last_page} onClick={() => onPageChange(current_page + 1)}>
          Next
        </Button>
      </div>
    </div>
  );
}