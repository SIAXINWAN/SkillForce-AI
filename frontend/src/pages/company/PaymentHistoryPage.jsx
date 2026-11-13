import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, PageHeader, Pagination, Table,
} from '../../components/ui';
import { formatDateTime } from '../../utils/format';

export default function PaymentHistoryPage() {
    const navigate = useNavigate();
    const [rows, setRows] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [expandedPayment, setExpandedPayment] = useState(null);

    const load = useCallback(async () => {
        try {
            const res = await client.get('/company/receipts/payment-history', {
                params: { page },
            });
            setRows(res.data.data.items || []);
            setPagination(res.data.data.pagination);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    const changePage = (p) => {
        setPage(p);
        setLoading(true);
    };

    const togglePayment = (id) => {
        setExpandedPayment(expandedPayment === id ? null : id);
    };

    const isExpanded = (id) => expandedPayment === id;

    const downloadProof = async (paymentId, proofFile) => {
        try {
            const res = await client.get(`/company/receipts/${paymentId}/download-proof`, {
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
            <PageHeader title="Payment History" />
            <Alert>{error}</Alert>
            <Card>
                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : rows.length === 0 ? (
                    <div className="empty-state">No payment history yet.</div>
                ) : (
                    <>
                        <Table
                            columns={[
                                { key: 'id', header: 'Payment #' },
                                { key: 'amount', header: 'Amount', render: (r) => `RM ${Number(r.amount || 0).toFixed(2)}` },
                                { key: 'paid_at', header: 'Paid At', render: (r) => formatDateTime(r.paid_at) ?? '-' },
                                { key: 'receipt_count', header: 'Receipts', render: (r) => r.receipts?.length ?? 0 },
                                {
                                    key: 'actions',
                                    header: 'Actions',
                                    render: (r) => (
                                        <div style={{ display: 'flex', gap: 4 }}>
                                            <Button
                                                size="sm"
                                                variant="secondary"
                                                onClick={() => togglePayment(r.id)}
                                            >
                                                {isExpanded(r.id) ? 'Hide Details' : 'Show Details'}
                                            </Button>
                                            {r.payment_proof_file && (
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
                            ]}
                            rows={rows}
                            emptyText="No payment history yet."
                        />
                        {rows.map((r) => (
                            isExpanded(r.id) && (
                                <div
                                    key={`expanded-${r.id}`}
                                    style={{
                                        border: '1px solid #e5e7e5',
                                        borderRadius: 4,
                                        background: '#fafafa',
                                        margin: '8px 0',
                                        padding: 12,
                                    }}
                                >
                                    <p style={{ margin: 0, fontSize: '0.9em', fontWeight: 600 }}>
                                        Receipts in this payment ({r.receipts?.length ?? 0}):
                                    </p>
                                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
                                        {r.receipts?.map((receipt) => (
                                            <div
                                                key={receipt.id}
                                                style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    padding: 6,
                                                    border: '1px solid #ddd',
                                                    borderRadius: 4,
                                                    background: '#fff',
                                                }}
                                            >
                                                <div style={{ flex: 1, minWidth: 0, marginRight: 12 }}>
                                                    <p style={{ margin: 0, fontSize: '0.9em', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                                        #{receipt.id} - {receipt.title ?? 'No title'}
                                                    </p>
                                                    <p style={{ margin: 2, fontSize: '0.85em', color: '#6B7280' }}>
                                                        {receipt.student_name ?? '-'} • RM {Number(receipt.amount || 0).toFixed(2)} • {receipt.expense_date ?? '-'}
                                                    </p>
                                                </div>
                                                <div style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
                                                    <Badge status={receipt.status} />
                                                    {receipt.receipt_file && (
                                                        <Button
                                                            size="sm"
                                                            variant="secondary"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                navigate(`/company/receipts/${receipt.id}`);
                                                            }}
                                                        >
                                                            View
                                                        </Button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            ))
                        )}
                    </>
                )}
                <Pagination pagination={pagination} onPageChange={changePage} />
            </Card>
        </>
    );
}
