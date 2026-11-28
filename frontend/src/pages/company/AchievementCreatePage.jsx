import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Button, Card, Input, PageHeader, Select, Textarea,
} from '../../components/ui';

export default function AchievementCreatePage() {
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const [workers, setWorkers] = useState([]);
    const [assignments, setAssignments] = useState([]);
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [feedback, setFeedback] = useState('');
    const [type, setType] = useState('');
    const [file_type, setFileType] = useState('image');
    const [worker_id, setWorkerId] = useState('');
    const [assignment_id, setAssignmentId] = useState('');
    const [file, setFile] = useState(null);
    const [previewUrl, setPreviewUrl] = useState(null);

    const load = useCallback(async () => {
        try {
            const [wRes, aRes] = await Promise.all([
                client.get('/company/workers'),
                client.get('/company/assignments'),
            ]);
            const workerItems = wRes.data.data.items || [];
            setWorkers(workerItems);
            setAssignments(aRes.data.data.items || []);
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

    const filteredAssignments = assignments.filter((a) => {
        if (!worker_id) return false;
        const aWorkerId = a.worker_id ?? a.worker?.id;
        return aWorkerId && String(aWorkerId) === String(worker_id);
    });

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setAssignmentId('');
    }, [worker_id]);

    const handleFile = (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        const isImage = ['image/jpeg', 'image/jpg', 'image/png'].includes(file.type);
        const isPdf = file.type === 'application/pdf';
        if (!isImage && !isPdf) {
            setError('Invalid file type. Use JPG, PNG or PDF.');
            setFile(null);
            setFileType('image');
            setPreviewUrl(null);
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            setError('File too large. Max 5 MB.');
            setFile(null);
            setFileType('image');
            setPreviewUrl(null);
            return;
        }
        if (type === 'badge' && !isImage) {
            setError('Badge must have an image file.');
            setFile(null);
            setFileType('image');
            setPreviewUrl(null);
            return;
        }
        const derivedFileType = isPdf ? 'pdf' : 'image';
        setFile(file);
        setFileType(derivedFileType);
        setPreviewUrl(URL.createObjectURL(file));
        setError('');
    };

    const submitBadge = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setNotice('');

        const missing = [];
        if (!title) missing.push('Title');
        if (!description) missing.push('Description');
        if (!type) missing.push('Type');
        if (!file) missing.push('Badge file');
        if (!worker_id) missing.push('Worker');
        if (missing.length > 0) {
            setError(`Required fields missing: ${missing.join(', ')}.`);
            setSaving(false);
            return;
        }

        const formData = new FormData();
        formData.append('title', title);
        formData.append('description', description);
        formData.append('feedback', feedback || '');
        formData.append('type', type);
        formData.append('file_type', file_type);
        formData.append('worker_id', worker_id);
        if (assignment_id) formData.append('assignment_id', assignment_id);
        formData.append('file', file);

        try {
            await client.post('/company/badges', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            setNotice('Achievement issued successfully.');
            navigate('/company/badges');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="empty-state">Loading...</div>;

    return (
        <>
            <PageHeader
                title="Issue Achievement"
                breadcrumbs={[
                    { label: 'Badges', to: '/company/badges' },
                    { label: 'Issue Achievement' },
                ]}
            />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>
            <Card title="Issue Achievement">
                <form onSubmit={submitBadge}>
                    <Input
                        label="Title"
                        name="title"
                        type="text"
                        value={title}
                        onChange={(e) => setTitle(e.target.value)}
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
                    <Textarea
                        label="Feedback"
                        name="feedback"
                        value={feedback}
                        onChange={(e) => setFeedback(e.target.value)}
                        maxLength={1000}
                    />
                    <div className="field">
                        <label htmlFor="type">
                            Type <span className="required"> *</span>
                        </label>
                        <Select
                            id="type"
                            name="type"
                            value={type}
                            onChange={(e) => setType(e.target.value)}
                            required
                            options={[
                                { value: '', label: 'Select type...' },
                                { value: 'badge', label: 'Badge' },
                                { value: 'certificate', label: 'Certificate' },
                            ]}
                        />
                    </div>
                    <div className="field">
                        <label htmlFor="worker_id">
                            Worker <span className="required"> *</span>
                        </label>
                        <Select
                            id="worker_id"
                            name="worker_id"
                            value={worker_id}
                            onChange={(e) => setWorkerId(e.target.value)}
                            required
                            options={[
                                { value: '', label: 'Select worker...' },
                                ...workers.map((w) => ({
                                    value: w.id,
                                    label: `${w.student?.name} (${w.student?.email})`,
                                })),
                            ]}
                        />
                    </div>
                    <div className="field">
                        <label htmlFor="assignment_id">
                            Assignment (optional)
                        </label>
                        <Select
                            id="assignment_id"
                            name="assignment_id"
                            value={assignment_id}
                            onChange={(e) => setAssignmentId(e.target.value)}
                            options={[
                                { value: '', label: 'No assignment' },
                                ...filteredAssignments.map((a) => ({
                                    value: a.id,
                                    label: `${a.id} - ${a.title} (${a.order?.client_name ?? '-'})`,
                                })),
                            ]}
                        />
                    </div>
                    <div className="field">
                        <label htmlFor="achievement_file">
                            Achievement File <span className="required"> *</span>
                        </label>
                        <input
                            id="achievement_file"
                            type="file"
                            accept=".jpg,.jpeg,.png,.pdf"
                            onChange={handleFile}
                            required
                        />
                        {file && (
                            <div style={{ marginTop: 8 }}>
                                <p style={{ fontSize: '0.85em', color: '#666', marginBottom: 4 }}>
                                    {file.name} ({Math.round(file.size / 1024)} KB)
                                </p>
                                {previewUrl && file.type.startsWith('image/') && (
                                    <img
                                        src={previewUrl}
                                        alt="Preview"
                                        style={{ width: '100%', maxWidth: 300, height: 'auto', border: '1px solid #ddd', borderRadius: 4 }}
                                    />
                                )}
                                {previewUrl && file.type === 'application/pdf' && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85em', color: '#666' }}>
                                        📄 PDF preview not supported — file will be uploaded as-is.
                                    </div>
                                )}
                            </div>
                        )}
                        <div className="form-actions">
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={() => navigate('/company/badges')}
                                disabled={saving}
                            >
                                Cancel
                            </Button>
                            <Button
                                type="submit"
                                variant="primary"
                                disabled={saving}
                            >
                                {saving ? 'Issuing...' : 'Issue Achievement'}
                            </Button>
                        </div>
                    </div>
                </form>
            </Card>
        </>
    );
}
