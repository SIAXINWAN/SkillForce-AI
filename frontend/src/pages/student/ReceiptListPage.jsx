import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { collectSuggestions } from '../../utils/suggestions';
import {
    Alert, Badge, Button, Card, Input, PageHeader, Pagination, Select, Table,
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
    const [searchText, setSearchText] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [knownRows, setKnownRows] = useState([]);

    useEffect(() => {
        if (rows.length > 0) {
            setKnownRows((prev) => {
                const map = new Map(prev.map((r) => [r.id, r]));
                rows.forEach((r) => map.set(r.id, r));
                return Array.from(map.values());
            });
        }
    }, [rows]);

    const receiptSuggestions = useMemo(
        () => collectSuggestions(knownRows, [(r) => r.title]),
        [knownRows]
    );

    const load = useCallback(async () => {
        try {
            const res = await client.get('/student/receipts', {
                params: { page, status: statusFilter, search: searchText, start_date: startDate, end_date: endDate },
            });
            setRows(res.data.data.items || []);
            setPagination(res.data.data.pagination);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [page, statusFilter, searchText, startDate, endDate]);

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
        { key: 'title', header: 'Task' },
        { key: 'amount', header: 'Amount', render: (r) => `RM ${Number(r.amount || 0).toFixed(2)}` },
        { key: 'expense_date', header: 'Expense Date', render: (r) => r.expense_date ?? '-' },
        { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
        {
            key: 'actions',
            header: 'Actions',
            render: (r) => (
                <div style={{ display: 'flex', gap: 4 }}>
                    {r.status === 'pending' && (
                        <Button
                            size="sm"
                            variant="danger"
                            onClick={() => deleteReceipt(r.id)}
                        >
                            Delete
                        </Button>
                    )}
                    {r.status === 'paid' && r.payment_proof_file && (
                        <Button
                            size="sm"
                            variant="secondary"
                            onClick={(e) => {
                                e.stopPropagation();
                                downloadProof(r.id, r.payment_proof_file);
                            }}
                        >
                            Download Proof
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

    const downloadProof = async (paymentId, proofFile) => {
        try {
            const res = await client.get(`/student/receipts/${paymentId}/download-proof`, {
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            const disposition = res.headers['content-disposition'] || '';
            const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
            const ext = proofFile && proofFile.includes('.')
                ? '.' + proofFile.split('.').pop()
                : '';
            const fallbackName = `payment_${paymentId}_proof${ext}`;
            link.setAttribute('download', filenameMatch ? filenameMatch[1].replace(/['"]/g, '') : fallbackName);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    return (
        <>
            <PageHeader title="Expense Receipts" />
            <Alert>{error}</Alert>
            <Card>
                <div className="filter-bar" style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                    <Input
                        label="Search"
                        name="search"
                        placeholder="Search by assignment title"
                        value={searchText}
                        suggestions={receiptSuggestions}
                        onSelectSuggestion={(val) => setSearchText(val)}
                        onChange={(e) => setSearchText(e.target.value)}
                        style={{ flex: '1 1 220px', minWidth: 200 }}
                    />
                    <Input
                        label="Expense Date From"
                        name="start_date"
                        type="date"
                        value={startDate}
                        max={endDate || undefined}
                        onChange={(e) => setStartDate(e.target.value)}
                        style={{ flex: '0 1 170px', minWidth: 150 }}
                    />
                    <Input
                        label="Expense Date To"
                        name="end_date"
                        type="date"
                        value={endDate}
                        min={startDate || undefined}
                        onChange={(e) => setEndDate(e.target.value)}
                        style={{ flex: '0 1 170px', minWidth: 150 }}
                    />
                    <Select
                        label="Status"
                        name="status"
                        value={statusFilter}
                        options={STATUS_FILTER}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        style={{ flex: '0 1 170px', minWidth: 150 }}
                    />
                    {(searchText || startDate || endDate || statusFilter) && (
                        <Button
                            variant="secondary"
                            onClick={() => {
                                setSearchText('');
                                setStartDate('');
                                setEndDate('');
                                setStatusFilter('');
                                setPage(1);
                            }}
                        >
                            Clear
                        </Button>
                    )}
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
