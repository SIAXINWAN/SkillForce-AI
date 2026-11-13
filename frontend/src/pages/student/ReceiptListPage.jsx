import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, PageHeader, Pagination, Select, Table,
} from '../../components/ui';

const STATUS_FILTER = [
    { value: '', label: 'All' },
    { value: 'pending', label: 'Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'paid', label: 'Paid' },
];

export default function ReceiptListPage() {
    const navigate = useNavigate();
    const [rows, setRows] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [statusFilter, setStatusFilter] = useState('');

    const load = useCallback(async () => {
        try {
            const res = await client.get('/student/receipts', {
                params: { page, status: statusFilter },
            });
            setRows(res.data.data.items || []);
            setPagination(res.data.data.pagination);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [page, statusFilter]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    const changePage = (p) => {
        setPage(p);
        setLoading(true);
    };

    const columns = [
        { key: 'id', header: 'Receipt #' },
        { key: 'title', header: 'Assignment' },
        { key: 'amount', header: 'Amount', render: (r) => `RM ${Number(r.amount || 0).toFixed(2)}` },
        { key: 'expense_date', header: 'Expense Date', render: (r) => r.expense_date ?? '-' },
        { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
        {
            key: 'actions',
            header: 'Actions',
            render: (r) => (
                <div style={{ display: 'flex', gap: 4 }}>
                    <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => navigate(`/student/receipts/${r.id}`)}
                    >
                        View
                    </Button>
                    {r.status === 'pending' && (
                        <Button
                            size="sm"
                            variant="danger"
                            onClick={() => deleteReceipt(r.id)}
                        >
                            Delete
                        </Button>
                    )}
                </div>
            ),
        },
    ];

    const deleteReceipt = async (receiptId) => {
        if (!window.confirm('Delete this receipt? This cannot be undone.')) return;
        try {
            await client.delete(`/student/receipts/${receiptId}`);
            load();
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    return (
        <>
            <PageHeader title="Expense Receipts" />
            <Alert>{error}</Alert>
            <Card>
                <div className="filter-bar" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Select
                        name="status"
                        value={statusFilter}
                        options={STATUS_FILTER}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        style={{ flex: 1, minWidth: 150 }}
                    />
                </div>
                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table
                        columns={columns}
                        rows={rows}
                        emptyText="No expense receipts yet."
                        onRowClick={(r) => navigate(`/student/receipts/${r.id}`)}
                    />
                )}
                <Pagination pagination={pagination} onPageChange={changePage} />
            </Card>
        </>
    );
}
