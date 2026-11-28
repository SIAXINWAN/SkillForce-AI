import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Button, Card, Input, PageHeader, Textarea,
} from '../../components/ui';

const ALLOWED_STATUSES = ['assigned', 'in_progress', 'needs_correction'];

export default function SubmitReceiptPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [task, setTask] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [amount, setAmount] = useState('');
    const [expenseDate, setExpenseDate] = useState(new Date().toISOString().split('T')[0]);
    const [description, setDescription] = useState('');
    const [receiptFile, setReceiptFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let isMounted = true;
        const loadTask = async () => {
            try {
                const res = await client.get(`/student/tasks/${id}`);
                if (isMounted) {
                    setTask(res.data.data);
                    setError('');
                }
            } catch (err) {
                if (isMounted) setError(parseApiError(err).message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        loadTask();
        return () => {
            isMounted = false;
            if (previewUrl) URL.revokeObjectURL(previewUrl);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id]);

    const handleFile = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'].includes(file.type)) {
            setError('Invalid file type. Use JPG, PNG or PDF.');
            setReceiptFile(null);
            setPreviewUrl(null);
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setError('File too large. Max 5 MB.');
            setReceiptFile(null);
            setPreviewUrl(null);
            return;
        }
        setReceiptFile(file);
        setPreviewUrl(URL.createObjectURL(file));
        setError('');
    };

    const submitReceipt = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setNotice('');

        if (!amount || !expenseDate || !description || !receiptFile) {
            setError('All fields including receipt file are required.');
            setSaving(false);
            return;
        }
        if (Number(amount) <= 0) {
            setError('Amount must be greater than RM 0.00.');
            setSaving(false);
            return;
        }

        const formData = new FormData();
        formData.append('amount', amount);
        formData.append('expense_date', expenseDate);
        formData.append('description', description);
        formData.append('receipt_file', receiptFile);

        try {
            await client.post(`/student/tasks/${id}/receipts`, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setNotice('Receipt submitted successfully.');
            navigate(`/student/tasks/${id}`);
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="empty-state">Loading...</div>;
    if (!task) return <div className="empty-state">Task not found.</div>;

    const canSubmit = ALLOWED_STATUSES.includes(task.status);
    const isWorkerInactive = task.worker?.status === 'inactive';

    return (
        <>
            <PageHeader
                title="Submit Expense Receipt"
                breadcrumbs={[
                    { label: 'My Tasks', to: '/student/tasks' },
                    { label: task.title || `Task #${id}`, to: `/student/tasks/${id}` },
                    { label: 'Submit Expense Receipt' },
                ]}
            />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <Card title="Submit Receipt">
                {!canSubmit && (
                    <div className="empty-state">
                        Receipts can only be submitted for assigned, in-progress, or needs-correction assignments.
                    </div>
                )}
                {isWorkerInactive && (
                    <div className="empty-state">
                        Worker terminated — view only mode.
                    </div>
                )}
                {canSubmit && !isWorkerInactive && (
                    <form onSubmit={submitReceipt}>
                        <Input
                            label="Amount (RM)"
                            name="amount"
                            type="number"
                            min="0"
                            step="0.01"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            required
                        />
                        <Input
                            label="Expense Date"
                            name="expense_date"
                            type="date"
                            value={expenseDate}
                            onChange={(e) => setExpenseDate(e.target.value)}
                            required
                        />
                        <Textarea
                            label="Description"
                            name="description"
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            required
                            maxLength={1000}
                        />
                        <div className="field">
                            <label htmlFor="receipt_file">
                                Receipt File <span className="required"> *</span>
                            </label>
                            <input
                                id="receipt_file"
                                type="file"
                                accept=".jpg,.jpeg,.png,.pdf"
                                onChange={handleFile}
                                required
                            />
                            {receiptFile && (
                                <div style={{ marginTop: 8 }}>
                                    <p style={{ fontSize: '0.85em', color: '#666', marginBottom: 4 }}>
                                        {receiptFile.name} ({Math.round(receiptFile.size / 1024)} KB)
                                    </p>
                                    {previewUrl && receiptFile.type.startsWith('image/') && (
                                        <img
                                            src={previewUrl}
                                            alt="Preview"
                                            style={{ width: '100%', maxWidth: 300, height: 'auto', border: '1px solid #ddd', borderRadius: 4 }}
                                        />
                                    )}
                                    {previewUrl && receiptFile.type === 'application/pdf' && (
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
                                onClick={() => navigate(`/student/tasks/${id}`)}
                                disabled={saving}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="primary"
                                disabled={saving || !canSubmit || isWorkerInactive}
                            >
                                {saving ? 'Submitting...' : 'Submit Receipt'}
                            </Button>
                        </div>
                    </form>
                )}
            </Card>
        </>
    );
}
