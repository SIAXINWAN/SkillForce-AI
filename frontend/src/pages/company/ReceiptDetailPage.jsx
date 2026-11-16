import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, PageHeader, Textarea,
} from '../../components/ui';
import { formatDateTime } from '../../utils/format';
import Modal from '../../components/ui/Modal';

export default function ReceiptDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [receipt, setReceipt] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [rejectOpen, setRejectOpen] = useState(false);
    const [rejectNotes, setRejectNotes] = useState('');
    const [rejectSaving, setRejectSaving] = useState(false);

    useEffect(() => {
        let isMounted = true;
        const loadReceipt = async () => {
            try {
                const res = await client.get(`/company/receipts/${id}`);
                if (isMounted) {
                    setReceipt(res.data.data);
                    setError('');
                }
            } catch (err) {
                if (isMounted) setError(parseApiError(err).message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        loadReceipt();
        return () => { isMounted = false; };
    }, [id]);

    const downloadReceipt = async () => {
        try {
            const res = await client.get(`/company/receipts/${id}/download`, {
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            const disposition = res.headers['content-disposition'] || '';
            const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
            const ext = receipt?.receipt_file && receipt.receipt_file.includes('.')
                ? '.' + receipt.receipt_file.split('.').pop()
                : '';
            const fallbackName = `task_${receipt?.assignment_id}_receipt_${id}${ext}`;
            link.setAttribute('download', filenameMatch ? filenameMatch[1].replace(/['"]/g, '') : fallbackName);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    const downloadProof = async () => {
        try {
            const res = await client.get(`/company/receipts/${receipt?.payment_id}/download-proof`, {
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            const disposition = res.headers['content-disposition'] || '';
            const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
            const ext = receipt?.payment_proof_file && receipt.payment_proof_file.includes('.')
                ? '.' + receipt.payment_proof_file.split('.').pop()
                : '';
            const fallbackName = `payment_${receipt?.payment_id}_proof${ext}`;
            link.setAttribute('download', filenameMatch ? filenameMatch[1].replace(/['"]/g, '') : fallbackName);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    const approveReceipt = async () => {
        try {
            const res = await client.patch(`/company/receipts/${id}/approve`, {});
            setNotice('Receipt approved.');
            setReceipt(res.data.data);
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    const rejectReceipt = async () => {
        setRejectSaving(true);
        setError('');
        try {
            const res = await client.patch(`/company/receipts/${id}/reject`, {
                company_notes: rejectNotes,
            });
            setNotice('Receipt rejected.');
            setReceipt(res.data.data);
            setRejectOpen(false);
            setRejectNotes('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setRejectSaving(false);
        }
    };

    if (loading) return <div className="empty-state">Loading...</div>;
    if (!receipt) return <div className="empty-state">Receipt not found.</div>;

    const canApproveOrReject = receipt.status === 'pending';

    return (
        <>
            <PageHeader
                title="Receipt Details"
                action={<Button onClick={() => navigate('/company/receipts')} variant="secondary">Back</Button>}
            />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <Card title="Receipt Details">
                <p><strong>Receipt ID:</strong> {receipt.id}</p>
                <p><strong>Assignment:</strong> {receipt.title ?? receipt.assignment_id ?? '-'}</p>
                <p><strong>Student:</strong> {receipt.student?.name ?? '-'}</p>
                <p><strong>Amount:</strong> RM {Number(receipt.amount || 0).toFixed(2)}</p>
                <p><strong>Expense Date:</strong> {receipt.expense_date ?? '-'}</p>
                <p><strong>Description:</strong> {receipt.description ?? '-'}</p>
                <p><strong>Status:</strong> <Badge status={receipt.status} /></p>
                {receipt.company_notes && (
                    <p><strong>Company Notes:</strong> {receipt.company_notes}</p>
                )}
                {receipt.payment_id && (
                    <p><strong>Payment ID:</strong> {receipt.payment_id}</p>
                )}
                {receipt.student_confirmed_at && (
                    <p><strong>Confirmed At:</strong> {formatDateTime(receipt.student_confirmed_at)}</p>
                )}
                <p><strong>Created At:</strong> {formatDateTime(receipt.created_at)}</p>
                {receipt.receipt_file && (
                    <Button variant="secondary" size="sm" onClick={downloadReceipt}>
                        Download Receipt File
                    </Button>
                )}
                {receipt.payment_id && receipt.payment_proof_file && (
                    <Button variant="secondary" size="sm" onClick={downloadProof} style={{ marginLeft: 8 }}>
                        Download Payment Proof
                    </Button>
                )}
            </Card>

            {canApproveOrReject && (
                <>
                    <div style={{ height: 16 }} />
                    <Card title="Actions">
                        <div style={{ display: 'flex', gap: 8 }}>
                            <Button
                                variant="secondary"
                                onClick={approveReceipt}
                                disabled={receipt.status !== 'pending'}
                            >
                                Approve Receipt
                            </Button>
                            <Button
                                variant="danger"
                                onClick={() => setRejectOpen(true)}
                                disabled={receipt.status !== 'pending'}
                            >
                                Reject Receipt
                            </Button>
                        </div>
                    </Card>
                </>
            )}

            {rejectOpen && (
                <Modal
                    title="Reject Receipt"
                    confirmText="Reject"
                    confirmVariant="danger"
                    busy={rejectSaving}
                    onClose={() => setRejectOpen(false)}
                    onConfirm={rejectReceipt}
                >
                    <Textarea
                        label="Rejection Notes"
                        name="rejectNotes"
                        value={rejectNotes}
                        onChange={(e) => setRejectNotes(e.target.value)}
                        required
                        maxLength={1000}
                    />
                </Modal>
            )}
        </>
    );
}
