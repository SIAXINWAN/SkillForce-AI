import EmptyState from './EmptyState';

export default function Table({
  columns,
  rows,
  emptyText,
  onRowClick,
  onRowMouseEnter,
  fixedLayout = false,
  minWidth,
}) {
  if (!rows || rows.length === 0) return <EmptyState message={emptyText} />;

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
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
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
    </div>
  );
}
