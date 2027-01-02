import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import { collectSuggestions } from '../../utils/suggestions';
import { studentWorkCompaniesQuery } from '../../queries/navigationQueries';
import {
    Alert, Badge, Button, Card, PageHeader, Pagination, Table, TableFilterBar,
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
    const [page, setPage] = useState(1);
    const [statusFilter, setStatusFilter] = useState('');
    const [searchText, setSearchText] = useState('');
    const [startDate, setStartDate] = useState('');
    const [endDate, setEndDate] = useState('');
    const [companyFilter, setCompanyFilter] = useState('');
    const [knownRows, setKnownRows] = useState([]);
    const [mutationError, setMutationError] = useState('');
    const filters = {
        page,
        status: statusFilter,
        search: searchText,
        start_date: startDate,
        end_date: endDate,
        company_id: companyFilter,
    };
    const { data: companies = [] } = useQuery(studentWorkCompaniesQuery());

    const {
        data,
        isLoading: loading,
        error: queryError,
    } = useQuery({
        queryKey: ['/student/receipts', filters],
        queryFn: async () => {
            const res = await client.get('/student/receipts', { params: filters });
            return res.data.data;
        },
        staleTime: 3 * 60 * 1000,
        placeholderData: (previous) => previous,
    });

    const rows = useMemo(() => data?.items || [], [data?.items]);
    const pagination = data?.pagination || null;
    const error = mutationError || (queryError ? parseApiError(queryError).message : '');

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

    const changePage = (p) => {
        setPage(p);
    };

    const columns = [
        { key: 'id', header: 'Receipt', sortType: 'number' },
        ...(companies.length > 1 ? [{ key: 'company', header: 'Company', sortType: 'string', sortValue: (r) => r.company?.name, render: (r) => r.company?.name ?? '-' }] : []),
        { key: 'title', header: 'Task', sortType: 'string' },
        { key: 'amount', header: 'Amount', sortType: 'number', render: (r) => `RM ${Number(r.amount || 0).toFixed(2)}` },
        { key: 'expense_date', header: 'Expense Date', sortType: 'date', render: (r) => formatDate(r.expense_date) },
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
            setMutationError('');
        } catch (err) {
            setMutationError(parseApiError(err).message);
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
            setMutationError(parseApiError(err).message);
        }
    };

    return (
        <>
            <PageHeader title="Expense Receipts" />
            <Alert>{error}</Alert>
            <Card>
                <TableFilterBar
                    searchValue={searchText}
                    searchPlaceholder="Search by task name"
                    searchSuggestions={receiptSuggestions}
                    onSearchChange={(value) => { setPage(1); setSearchText(value); }}
                    filters={[
                        { name: 'start_date', type: 'date', lang: 'en-US', value: startDate, label: 'Start date', placeholder: 'Expense date from', max: endDate || undefined, onChange: (value) => { setPage(1); setStartDate(value); } },
                        { name: 'end_date', type: 'date', lang: 'en-US', value: endDate, label: 'End date', placeholder: 'Expense date to', min: startDate || undefined, onChange: (value) => { setPage(1); setEndDate(value); } },
                        { name: 'status', value: statusFilter, options: STATUS_FILTER, placeholder: 'Receipt status', onChange: (value) => { setPage(1); setStatusFilter(value); } },
                        ...(companies.length > 1 ? [{ name: 'company_id', value: companyFilter, options: [{ value: '', label: 'All companies' }, ...companies.map((company) => ({ value: String(company.id), label: company.name }))], placeholder: 'Company', title: companies.find((company) => String(company.id) === companyFilter)?.name || 'All companies', className: 'table-filter-select-company', onChange: (value) => { setPage(1); setCompanyFilter(value); } }] : []),
                    ]}
                />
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
                <Pagination pagination={pagination} onPageChange={changePage} label="receipts" />
            </Card>
        </>
    );
}
