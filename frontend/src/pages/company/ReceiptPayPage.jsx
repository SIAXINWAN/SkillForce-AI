import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Button, Card, PageHeader, Table,
} from '../../components/ui';

export default function ReceiptPayPage() {
    const navigate = useNavigate();
    const [rows, setRows] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [selectedIds, setSelectedIds] = useState(new Set());
    const [proofFile, setProofFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [paySaving, setPaySaving] = useState(false);

    const load = useCallback(async () => {
        try {
            const res = await client.get('/company/receipts', {
                params: { status: 'approved' },
            });
            setRows(res.data.data.items || []);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    const toggleSelect = (id) => {
        setSelectedIds((prev) => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    const isSelected = (id) => selectedIds.has(id);

    const handleProof = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'].includes(file.type)) {
            setError('Invalid file type. Use JPG, PNG or PDF.');
            setProofFile(null);
            setPreviewUrl(null);
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setError('File too large. Max 5 MB.');
            setProofFile(null);
            setPreviewUrl(null);
            return;
        }
        setProofFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        setError('');
    };

    const payReceipts = async () => {
        if (selectedIds.size === 0) {
            setError('Select at least one approved receipt.');
            return;
        }
        if (!proofFile) {
            setError('Payment proof file is required.');
            return;
        }

        setPaySaving(true);
        setError('');
        setNotice('');

        const formData = new FormData();
        selectedIds.forEach((id) => formData.append('receipts_id[]', id));
        formData.append('payment_proof_file', proofFile);

        try {
            await client.post('/company/receipts/pay', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setNotice('Payment submitted successfully.');
            setSelectedIds(new Set());
            setProofFile(null);
            setPreviewUrl(null);
            const input = document.querySelector('input[type="file"]');
            if (input) input.value = '';
            load();
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setPaySaving(false);
        }
    };

    if (loading) return <div className="empty-state">Loading...</div>;

    const totalAmount = rows.filter((r) => selectedIds.has(r.id)).reduce((sum, r) => sum + Number(r.amount || 0), 0);

    const columns = [
        { key: 'id', header: 'Receipt #' },
        { key: 'description', header: 'Description' },
        { key: 'title', header: 'Assignment' },
        { key: 'student_name', header: 'Worker' },
        { key: 'amount', header: 'Amount', render: (r) => `RM ${Number(r.amount || 0).toFixed(2)}` },
    ];

    return (
        <>
            <PageHeader title="Batch Pay Receipts" />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>
            <Card title="Select Approved Receipts to Pay">
                {rows.length === 0 ? (
                    <div className="empty-state">No approved receipts available for payment.</div>
                ) : (
                    <>
                        <Table
                            columns={[
                                ...columns,
                                {
                                    key: 'actions',
                                    header: 'Actions',
                                    render: (r) => (
                                        <input
                                            type="checkbox"
                                            checked={isSelected(r.id)}
                                            onChange={() => toggleSelect(r.id)}
                                        />
                                    ),
                                },
                            ]}
                            rows={rows}
                            emptyText="No approved receipts."
                        />
                        <div style={{ marginTop: 12, fontSize: '0.85em', color: '#666' }}>
                            {selectedIds.size} receipt selected ({selectedIds.size > 0 ? `RM ${totalAmount.toFixed(2)} total` : ''})
                        </div>
                    </>
                )}
            </Card>

            {selectedIds.size > 0 && (
                <Card title="Payment Proof">
                    <div className="field">
                        <label htmlFor="payment_proof_file">
                            Payment Proof File <span className="required"> *</span>
                        </label>
                        <input
                            id="payment_proof_file"
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            onChange={handleProof}
                            required
                        />
                        {proofFile && (
                            <div style={{ marginTop: 12 }}>
                                <p style={{ fontSize: '0.85em', color: '#666', marginBottom: 8 }}>
                                    {proofFile.name} ({Math.round(proofFile.size / 1024)} KB)
                                </p>
                                {previewUrl && proofFile.type.startsWith('image/') && (
                                    <img
                                        src={previewUrl}
                                        alt="Proof preview"
                                        style={{ width: '100%', maxWidth: 400, height: 'auto', border: '1px solid #ddd', borderRadius: 4 }}
                                    />
                                )}
                                {previewUrl && proofFile.type === 'application/pdf' && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85em', color: '#666' }}>
                                        📄 PDF preview not supported — file will be uploaded as-is.
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="form-actions">
                        <Button
                            type="button"
                            variant="secondary"
                            onClick={() => navigate('/company/receipts')}
                            disabled={paySaving}
                        >
                            Cancel
                        </Button>
                        <Button
                            type="button"
                            variant="primary"
                            onClick={payReceipts}
                            disabled={paySaving || !proofFile}
                        >
                            {paySaving ? 'Paying...' : 'Pay Receipts'}
                        </Button>
                    </div>
                </Card>
            )}
        </>
    );
}
