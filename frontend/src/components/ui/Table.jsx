import EmptyState from './EmptyState';

export default function Table({ columns, rows, emptyText, onRowClick }) {
    if (!rows || rows.length === 0) return <EmptyState message={emptyText} />;

    return (
        <table className="table">
            <thead>
            <tr>{columns.map((c) => <th key={c.key}>{c.header}</th>)}</tr>
            </thead>
            <tbody>
            {rows.map((row) => (
                <tr key={row.id} onClick={() => onRowClick && onRowClick(row)} style={{cursor: onRowClick ? 'pointer' : 'default'}}>
                    {columns.map((c) => (
                        <td key={c.key}>{c.render ? c.render(row) : row[c.key]}</td>
                    ))}
                </tr>
            ))}
            </tbody>
        </table>
    );
}