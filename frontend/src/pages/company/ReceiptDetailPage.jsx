import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, DetailPageShell, PageHeader, Textarea,
} from '../../components/ui';
import { formatDate, formatDateTime } from '../../utils/format';
import Modal from '../../components/ui/Modal';

export default function ReceiptDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data: fetchedReceipt, isLoading, isError, error: queryError, refetch } = useQuery({
        queryKey: ['company-receipt', id],
        queryFn: async () => (await client.get(`/company/receipts/${id}`)).data.data,
    });
    const [receiptOverride, setReceiptOverride] = useState(null);
    const receipt = receiptOverride || fetchedReceipt;
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [rejectOpen, setRejectOpen] = useState(false);
    const [rejectNotes, setRejectNotes] = useState('');
    const [rejectSaving, setRejectSaving] = useState(false);
    const [approving, setApproving] = useState(false);
    const [receiptPreviewUrl, setReceiptPreviewUrl] = useState('');
    const [paymentProofPreviewUrl, setPaymentProofPreviewUrl] = useState('');

    useEffect(() => {
        let active = true;
        const objectUrls = [];
        const loadPreview = async (endpoint, setter) => {
            try {
                const response = await client.get(endpoint, { responseType: 'blob' });
                const url = URL.createObjectURL(response.data);
                if (active) {
                    objectUrls.push(url);
                    setter(url);
                } else {
                    URL.revokeObjectURL(url);
                }
            } catch {
                if (active) setter('');
            }
        };

        setReceiptPreviewUrl('');
        setPaymentProofPreviewUrl('');
        if (receipt?.receipt_file) loadPreview(`/company/receipts/${id}/download`, setReceiptPreviewUrl);
        if (receipt?.payment_proof_file) loadPreview(`/company/receipts/${receipt.payment_id}/download-proof`, setPaymentProofPreviewUrl);

        return () => {
            active = false;
            objectUrls.forEach((url) => URL.revokeObjectURL(url));
        };
    }, [receipt?.id, receipt?.receipt_file, receipt?.payment_id, receipt?.payment_proof_file, id]);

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
        if (approving || receipt?.status !== 'pending') return;
        setApproving(true);
        setError('');
        try {
            const res = await client.patch(`/company/receipts/${id}/approve`, {});
            setNotice('Receipt approved.');
            setReceiptOverride(res.data.data);
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setApproving(false);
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
            setReceiptOverride(res.data.data);
            setRejectOpen(false);
            setRejectNotes('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setRejectSaving(false);
        }
    };

    if (isLoading || isError || !receipt) return <DetailPageShell isLoading={isLoading} isError={isError || (!isLoading && !receipt)} error={isError ? parseApiError(queryError).message : 'Receipt not found.'} onRetry={refetch} />;

    const canApproveOrReject = receipt.status === 'pending';

    return (
        <>
            <PageHeader
                title="Receipt Details"
                breadcrumbs={[
                    { label: 'Expense Receipts', to: '/company/receipts' },
                    { label: `Receipt #${receipt.id}` },
                ]}
            />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <Card title="Receipt Details">
                <p><strong>Receipt ID:</strong> {receipt.id}</p>
                <p><strong>Assignment:</strong> {receipt.title ?? receipt.assignment_id ?? '-'}</p>
                <p><strong>Student:</strong> {receipt.student?.name ?? '-'}</p>
                <p><strong>Amount:</strong> RM {Number(receipt.amount || 0).toFixed(2)}</p>
                <p><strong>Expense Date:</strong> {formatDate(receipt.expense_date)}</p>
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

                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                    {receipt.receipt_file && (
                        <Button variant="secondary" size="sm" onClick={downloadReceipt}>
                            Download Receipt File
                        </Button>
                    )}
                    {receipt.payment_id && receipt.payment_proof_file && (
                        <Button variant="secondary" size="sm" onClick={downloadProof}>
                            Download Payment Proof
                        </Button>
                    )}
                </div>

                {/* Inline Receipt & Payment Proof Preview */}
                {(receiptPreviewUrl || paymentProofPreviewUrl) && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16, marginTop: 18 }}>
                        {receiptPreviewUrl && (
                            <div style={{ border: '1px solid #e2e8f0', borderRadius: 10, padding: 12, background: '#f8fafc' }}>
                                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#334155', marginBottom: 8 }}>
                                    📄 Receipt File Preview
                                </div>
                                {/\.pdf$/i.test(receipt.receipt_file || '') ? (
                                    <iframe
                                        src={receiptPreviewUrl}
                                        title="Receipt PDF Preview"
                                        style={{ width: '100%', height: 320, border: '1px solid #cbd5e1', borderRadius: 6, background: '#fff' }}
                                    />
                                ) : (
                                    <img
                                        src={receiptPreviewUrl}
                                        alt="Receipt preview"
                                        style={{ width: '100%', maxHeight: 320, objectFit: 'contain', borderRadius: 6, background: '#fff', border: '1px solid #cbd5e1' }}
                                    />
                                )}
                            </div>
                        )}
                        {paymentProofPreviewUrl && (
                            <div style={{ border: '1px solid #bbf7d0', borderRadius: 10, padding: 12, background: '#f0fdf4' }}>
                                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#166534', marginBottom: 8 }}>
                                    💳 Payment Proof Preview
                                </div>
                                {/\.pdf$/i.test(receipt.payment_proof_file || '') ? (
                                    <iframe
                                        src={paymentProofPreviewUrl}
                                        title="Payment Proof PDF Preview"
                                        style={{ width: '100%', height: 320, border: '1px solid #86efac', borderRadius: 6, background: '#fff' }}
                                    />
                                ) : (
                                    <img
                                        src={paymentProofPreviewUrl}
                                        alt="Payment proof preview"
                                        style={{ width: '100%', maxHeight: 320, objectFit: 'contain', borderRadius: 6, background: '#fff', border: '1px solid #86efac' }}
                                    />
                                )}
                            </div>
                        )}
                    </div>
                )}
            </Card>

            {receipt.status === 'approved' && (
                <>
                    <div style={{ height: 16 }} />
                    <Card>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                            <div>
                                <strong style={{ fontSize: '15px', color: '#166534' }}>✅ Receipt Approved — Ready to Pay</strong>
                                <p className="text-muted" style={{ margin: '4px 0 0', fontSize: '13px' }}>
                                    Proceed to the Payment page to upload payment proof and mark this claim as Paid.
                                </p>
                            </div>
                            <Button variant="primary" onClick={() => navigate('/company/receipts/pay')}>
                                Proceed to Pay →
                            </Button>
                        </div>
                    </Card>
                </>
            )}

            {canApproveOrReject && (
                <>
                    <div style={{ height: 16 }} />
                    <Card title="Actions">
                        <div style={{ display: 'flex', gap: 8 }}>
                            <Button
                                variant="primary"
                                onClick={approveReceipt}
                                disabled={approving || receipt.status !== 'pending'}
                            >
                                {approving ? 'Approving...' : 'Approve Receipt'}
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
