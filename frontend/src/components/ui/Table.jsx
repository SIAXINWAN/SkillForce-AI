import EmptyState from './EmptyState';
import { useMemo, useState } from 'react';

export default function Table({
  columns,
  rows,
  emptyText,
  onRowClick,
  onRowMouseEnter,
  fixedLayout = false,
  minWidth,
  pagination,
  onPageChange,
  paginate = false,
  pageSize = 10,
  totalCount,
  recordLabel = 'records',
}) {
  const [sort, setSort] = useState(null);
  const [localPage, setLocalPage] = useState(1);
  const sortedRows = useMemo(() => {
    if (!sort) return rows;
    const column = columns.find((item) => item.key === sort.key);
    if (!column) return rows;
    const valueFor = column.sortValue || ((row) => row[column.key]);
    const direction = sort.direction === 'asc' ? 1 : -1;
    return [...rows].sort((a, b) => {
      const left = valueFor(a);
      const right = valueFor(b);
      if (left == null || left === '') return right == null || right === '' ? 0 : 1;
      if (right == null || right === '') return -1;
      if (column.sortType === 'number') return (Number(left) - Number(right)) * direction;
      if (column.sortType === 'date') return (new Date(left).getTime() - new Date(right).getTime()) * direction;
      return String(left).localeCompare(String(right), undefined, { numeric: true, sensitivity: 'base' }) * direction;
    });
  }, [rows, columns, sort]);
  const effectivePagination = pagination || (paginate ? {
    current_page: localPage,
    last_page: Math.max(1, Math.ceil(sortedRows.length / pageSize)),
    total: sortedRows.length,
    per_page: pageSize,
    from: sortedRows.length ? (localPage - 1) * pageSize + 1 : 0,
    to: Math.min(localPage * pageSize, sortedRows.length),
  } : null);
  const visibleRows = pagination || !paginate
    ? sortedRows
    : sortedRows.slice((localPage - 1) * pageSize, localPage * pageSize);
  const changePage = onPageChange || setLocalPage;
  const toggleSort = (column) => {
    if (!column.sortType) return;
    setSort((current) => {
      const initialDirection = column.sortType === 'date' ? 'desc' : 'asc';
      if (current?.key !== column.key) return { key: column.key, direction: initialDirection };
      if (current.direction === initialDirection) return { key: column.key, direction: initialDirection === 'asc' ? 'desc' : 'asc' };
      return null;
    });
  };

  if (!rows || rows.length === 0) {
    return (
      <div className="table-empty-wrap">
        <EmptyState message={emptyText} />
        {effectivePagination && (
          <div className="table-footer">
            <span>Showing 0 of {totalCount ?? effectivePagination.total} {recordLabel}</span>
            {effectivePagination.last_page > 1 && <div className="table-footer-controls">
              <button type="button" disabled>Previous</button><button type="button" disabled>Next</button>
            </div>}
          </div>
        )}
      </div>
    );
  }

  const handleRowKeyDown = (event, row) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onRowClick(row);
    }
  };

  return (
    <div className="table-responsive" style={{ width: '100%', overflowX: 'auto' }}>
      <table
        className="table"
        style={{
          ...(fixedLayout ? { tableLayout: 'fixed', width: '100%' } : null),
          ...(minWidth ? { minWidth } : null),
        }}
      >
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} style={c.width ? { width: c.width } : undefined}>
                {c.sortType ? (
                  <button type="button" className={`table-sort${sort?.key === c.key ? ' is-active' : ''}`} onClick={() => toggleSort(c)} aria-label={`Sort by ${c.header}${sort?.key === c.key ? `, ${sort.direction === 'asc' ? 'ascending' : 'descending'}` : ''}`}>
                    <span>{c.header}</span><span className="table-sort-icon" aria-hidden="true">{sort?.key === c.key ? (sort.direction === 'asc' ? '▲' : '▼') : '⇅'}</span>
                  </button>
                ) : c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visibleRows.map((row) => (
            <tr
              key={row.id}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              onMouseEnter={onRowMouseEnter ? () => onRowMouseEnter(row) : undefined}
              onKeyDown={onRowClick ? (event) => handleRowKeyDown(event, row) : undefined}
              tabIndex={onRowClick ? 0 : undefined}
              style={onRowClick ? { cursor: 'pointer' } : undefined}
            >
              {columns.map((c) => (
                <td key={c.key}>{c.render ? c.render(row) : row[c.key]}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {effectivePagination && (
        <div className="table-footer">
          <span>Showing {effectivePagination.from ?? (effectivePagination.total ? (effectivePagination.current_page - 1) * effectivePagination.per_page + 1 : 0)}–{effectivePagination.to ?? Math.min(effectivePagination.current_page * effectivePagination.per_page, effectivePagination.total)} of {totalCount ?? effectivePagination.total} {recordLabel}</span>
          {effectivePagination.last_page > 1 && <div className="table-footer-controls">
            <button type="button" disabled={effectivePagination.current_page <= 1} onClick={() => changePage(effectivePagination.current_page - 1)}>Previous</button>
            <button type="button" disabled={effectivePagination.current_page >= effectivePagination.last_page} onClick={() => changePage(effectivePagination.current_page + 1)}>Next</button>
          </div>}
        </div>
      )}
    </div>
  );
}
