import {useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Badge, Breadcrumbs, Button, Card, DetailPageShell, Input, Modal, Select, Textarea,
} from '../../components/ui';
import {formatDateTime} from '../../utils/format';

const DECISIONS = [
    {value: 'approved', label: 'Approved'},
    {value: 'correction_requested', label: 'Correction Requested'},
];

export default function AssignmentDetailPage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const {data, isLoading, isError, error: queryError, refetch} = useQuery({
        queryKey: ['company-assignment-review-detail', id],
        queryFn: async () => {
            const [assignmentRes, logsRes] = await Promise.all([
                client.get(`/company/assignments/${id}`),
                client.get(`/company/assignments/${id}/progress-log`),
            ]);
            return {assignment: assignmentRes.data.data, logs: logsRes.data.data.items || []};
        },
    });
    const assignment = data?.assignment;
    const logs = data?.logs || [];
    const reviews = assignment?.reviews || [];
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const [cancelling, setCancelling] = useState(false);
    const [cancellingModal, setCancellingModal] = useState(false);
    const [form, setForm] = useState({decision: '', feedback: '', rating: ''});
    const [previewFile, setPreviewFile] = useState(null);

    const downloadFile = async (fileId, fileName) => {
        try {
            const res = await client.get(`/company/proof-files/${fileId}`, {
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', fileName);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setActionError(parseApiError(err).message);
        }
    };

    const handleFormChange = (e) => {
        const {name, value} = e.target;
        if (name === 'decision' && value === 'correction_requested') {
            setForm((f) => ({...f, decision: value, rating: ''}));
        } else {
            setForm((f) => ({...f, [name]: value}));
        }
    };

    const submitReview = async () => {
        if (!form.decision) {
            setActionError('Decision is required.');
            return;
        }
        if (form.decision === 'approved' && (!form.rating || Number(form.rating) < 1 || Number(form.rating) > 5)) {
            setActionError('Rating 1-5 is required for approval.');
            return;
        }
        if (!form.feedback) {
            setActionError('Feedback is required.');
            return;
        }

        setSaving(true);
        setActionError('');
        try {
            const payload = {
                decision: form.decision,
                feedback: form.feedback,
            };
            if (form.decision === 'approved') {
                payload.rating = Number(form.rating);
            }

            const res = await client.post(`/company/assignments/${id}/review`, payload);
            const decision = res.data.data?.review?.decision;
            if (decision === 'approved') {
                setNotice('Task approved! You can now award a Badge or Certificate to this worker.');
            } else {
                setNotice('Revision requested. Waiting for worker to update progress and resubmit work.');
            }
            setForm({decision: '', feedback: '', rating: ''});
            refetch();
        } catch (err) {
            setActionError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    const openCancelModal = () => {
        setCancellingModal(true);
    };

    const closeCancelModal = () => {
        setCancellingModal(false);
    };

    const handleCancelConfirm = async () => {
        try {
            setCancelling(true);
            await client.post(`/company/assignments/${id}/cancel`);
            setNotice('Assignment cancelled.');
            refetch();
        } catch (err) {
            setActionError(parseApiError(err).message);
        } finally {
            setCancelling(false);
            setCancellingModal(false);
        }
    };

    if (isLoading || isError || !assignment) return <DetailPageShell isLoading={isLoading} isError={isError || (!isLoading && !assignment)} error={isError ? parseApiError(queryError).message : 'Assignment not found.'} onRetry={refetch} />;
    if (!assignment) return <div className="empty-state">Assignment not found.</div>;

    const canReview = assignment.status === 'submitted';
    const canCancel = ['assigned', 'in_progress', 'needs_correction'].includes(assignment.status);
    const canEdit = ['assigned', 'in_progress', 'needs_correction'].includes(assignment.status);

    return (
        <>
            <Breadcrumbs
                items={[
                    assignment.order?.id
                        ? { label: assignment.order.title || `Order #${assignment.order.id}`, to: `/company/orders/${assignment.order.id}` }
                        : { label: 'Assignments', onClick: () => navigate(-1) },
                    { label: assignment.title || `Assignment #${assignment.id}` },
                ]}
            />
            <div style={{display: 'flex', alignItems: 'start', gap: 24, marginBottom: 16}}>
                <div style={{flex: 1, minWidth: 0}}>
                    <h1 style={{
                        margin: 0,
                        fontSize: '1.5rem',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                    }}>
                        Assignment Detail - {assignment.id}: {assignment.title}
                    </h1>
                    <p style={{margin: 4, fontSize: '0.9em', color: '#666'}}>
                        Client: {assignment.order?.client_name ?? '-'}
                    </p>
                </div>
                <div style={{display: 'flex', alignItems: 'center', gap: 40, flexShrink: 0}}>
                    <Badge status={assignment.status}/>
                    <div style={{width: 120, minWidth: 70}}>
                        <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                            <div style={{
                                flex: 1,
                                height: 12,
                                background: '#e5e7e5',
                                borderRadius: 4,
                                overflow: 'hidden'
                            }}>
                                <div
                                    style={{
                                        height: '100%',
                                        width: `${assignment.progress_percent}%`,
                                        background: assignment.progress_percent >= 100 ? '#10b981' : '#3b82f6',
                                        transition: 'width 0.3s ease',
                                    }}
                                />
                            </div>
                            <span style={{
                                fontSize: '0.85em',
                                fontWeight: 600,
                                minWidth: 30,
                                textAlign: 'right'
                            }}>{assignment.progress_percent}%</span>
                        </div>
                    </div>
                    <div style={{display: 'flex', gap: 8}}>
                        {canEdit && (
                            <Button variant="secondary" size="sm" onClick={() => navigate(`/company/assignments/${id}/edit`)}>
                                Edit
                            </Button>
                        )}
                        {canCancel && (
                            <Button variant="danger" size="sm" onClick={openCancelModal} disabled={cancelling}>
                                {cancelling ? 'Cancelling...' : 'Cancel'}
                            </Button>
                        )}
                    </div>
                </div>
            </div>

            <Alert type="success">{notice}</Alert>
            <Alert>{actionError}</Alert>

            {assignment.status === 'needs_correction' && (
                <div style={{ marginBottom: 16, padding: '12px 16px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, fontSize: '13.5px', color: '#92400e' }}>
                    ⏳ <strong>Waiting for Worker Revision:</strong> Corrections were requested. Once the worker updates progress to 100% and resubmits their work, the <strong>Review Assignment</strong> panel will reappear here.
                </div>
            )}

            {assignment.status === 'approved' && (
                <div style={{ marginBottom: 16, padding: '12px 16px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <span style={{ fontSize: '13.5px', color: '#166534' }}>
                        ✅ <strong>Task Approved!</strong> You can now issue a verifiable Badge or Certificate to recognize this worker&apos;s achievement.
                    </span>
                    <Button size="sm" variant="primary" onClick={() => navigate('/company/badges/new')}>
                        Issue Badge / Certificate →
                    </Button>
                </div>
            )}

            <div style={{display: 'flex', gap: 20, flexWrap: 'wrap', marginBottom: 16}}>
                <div style={{flex: 1.5, minWidth: 280}}>
                    <Card title="Assignment Information">
                        <p><strong>Details:</strong> {assignment.details}</p>
                        <p><strong>Dispatch Date:</strong> {assignment.dispatch_date ?? '-'}</p>
                        <p style={{wordBreak: 'break-word'}}><strong>Dispatch Notes:</strong> {assignment.dispatch_notes ?? '-'}</p>
                        <p style={{wordBreak: 'break-word'}}><strong>Worker
                            Notes:</strong> {assignment.student_notes ?? '-'}</p>
                        {assignment.submitted_at && (
                            <p><strong>Submitted:</strong> {formatDateTime(assignment.submitted_at)}</p>
                        )}
                        <p><strong>Client Order:</strong> {assignment.order?.title ?? '-'}</p>
                        <p>
                            <strong>Worker:</strong> {assignment.worker?.student_name ?? '-'} ({assignment.worker?.status ?? '-'})
                        </p>
                    </Card>
                </div>

                <div style={{flex: 1, minWidth: 280}}>
                    <Card title="Review History">
                        {reviews.length === 0 ? (
                            <div className="empty-state">No reviews yet.</div>
                        ) : (
                            <table style={{width: '100%', borderCollapse: 'collapse'}}>
                                <thead>
                                <tr>
                                    <th style={{
                                        textAlign: 'left',
                                        padding: 8,
                                        borderBottom: '1px solid #ddd'
                                    }}>Decision
                                    </th>
                                    <th style={{
                                        textAlign: 'left',
                                        padding: 8,
                                        borderBottom: '1px solid #ddd'
                                    }}>Feedback
                                    </th>
                                    <th style={{
                                        textAlign: 'left',
                                        padding: 8,
                                        borderBottom: '1px solid #ddd'
                                    }}>Rating
                                    </th>
                                    <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Reviewed
                                        At
                                    </th>
                                </tr>
                                </thead>
                                <tbody>
                                {reviews.map((r) => (
                                    <tr key={r.id}>
                                        <td style={{padding: 8, borderBottom: '1px solid #ddd'}}><Badge
                                            status={r.decision}/></td>
                                        <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{r.feedback}</td>
                                        <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{r.rating ?? '-'}</td>
                                        <td style={{
                                            padding: 8,
                                            borderBottom: '1px solid #ddd'
                                        }}>{r.reviewed_at ? formatDateTime(r.reviewed_at) : '-'}</td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        )}
                    </Card>
                </div>
            </div>

            <div style={{display: 'flex', gap: 20, flexWrap: 'wrap'}}>
                <div style={{flex: canReview ? 1 : 1, minWidth: 280, width: canReview ? '50%' : '100%'}}>
                    <Card title="Progress Logs">
                        {logs.length === 0 ? (
                            <div className="empty-state">No progress logs yet.</div>
                        ) : (
                            <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
                                {logs.map((log) => (
                                    <div
                                        key={log.id}
                                        style={{
                                            border: '1px solid #e5e7e5',
                                            borderRadius: 6,
                                            padding: 12,
                                            background: '#fafafa',
                                            marginBottom: 0,
                                        }}
                                    >
                                        <div style={{
                                            display: 'flex',
                                            justifyContent: 'space-between',
                                            alignItems: 'flex-start',
                                            gap: 12,
                                            marginBottom: 4
                                        }}>
                                            <div style={{flex: 1, minWidth: 0}}>
                                                <span style={{
                                                    fontWeight: 600,
                                                    color: '#6b7280',
                                                    fontSize: '0.9em'
                                                }}>{logs.length - (logs.indexOf(log))}.</span>{' '}
                                                <span style={{
                                                    fontSize: '0.95em',
                                                    fontWeight: 700,
                                                    color: '#111827'
                                                }}>{log.caption ?? ''}</span>
                                            </div>
                                            {log.progress_percent !== null && (
                                                <div style={{width: 100, minWidth: 70, textAlign: 'right'}}>
                                                    <span style={{
                                                        fontSize: '0.9em',
                                                        fontWeight: 600,
                                                        color: '#111827'
                                                    }}>{log.progress_percent}%</span>
                                                </div>
                                            )}
                                        </div>
                                        {log.files && log.files.length > 0 && (
                                            <div style={{marginTop: 6}}>
                                                <span style={{
                                                    fontWeight: 600,
                                                    color: '#4b5563',
                                                    fontSize: '0.9em'
                                                }}>Files:</span>
                                                <div style={{display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4}}>
                                                    {log.files.map((f) => (
                                                        <div key={f.id} style={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: 4,
                                                            fontSize: '0.85em'
                                                        }}>
                                                            {f.mime_type.startsWith('image/') ? (
                                                                <img
                                                                    src={`${import.meta.env.VITE_API_URL}/company/proof-files/${f.id}`}
                                                                    alt={f.name}
                                                                    role="button"
                                                                    tabIndex={0}
                                                                    onClick={() => setPreviewFile(f)}
                                                                    onKeyDown={(event) => {
                                                                        if (event.key === 'Enter' || event.key === ' ') {
                                                                            event.preventDefault();
                                                                            setPreviewFile(f);
                                                                        }
                                                                    }}
                                                                    style={{
                                                                        width: 28,
                                                                        height: 28,
                                                                        objectFit: 'cover',
                                                                        borderRadius: 3,
                                                                        border: '1px solid #ddd',
                                                                        cursor: 'zoom-in',
                                                                    }}
                                                                />
                                                            ) : (
                                                                <span style={{fontSize: '1.3em'}}></span>
                                                            )}
                                                            <span title={f.name} style={{
                                                                maxWidth: 100,
                                                                overflow: 'hidden',
                                                                textOverflow: 'ellipsis',
                                                                whiteSpace: 'nowrap'
                                                            }}>{f.name}</span>
                                                            <Button size="sm" variant="secondary"
                                                                    onClick={() => downloadFile(f.id, f.name)}>Download</Button>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        )}
                    </Card>
                </div>

                {canReview && (
                    <div style={{flex: 1, minWidth: 280, width: '50%'}}>
                        <Card title="Review Assignment">
                            <form onSubmit={(e) => {
                                e.preventDefault();
                                submitReview();
                            }}>
                                <div style={{marginBottom: 12}}>
                                    <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                                        Decision <span className="required">*</span>
                                    </label>
                                    <Select
                                        name="decision"
                                        value={form.decision}
                                        onChange={handleFormChange}
                                        options={[{value: '', label: 'Select decision...'}, ...DECISIONS]}
                                        required
                                    />
                                </div>
                                <div style={{marginBottom: 12}}>
                                    <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                                        Feedback <span className="required">*</span>
                                    </label>
                                    <Textarea
                                        name="feedback"
                                        value={form.feedback}
                                        onChange={handleFormChange}
                                        placeholder="Write your feedback..."
                                        required
                                    />
                                </div>
                                {form.decision === 'approved' && (
                                <div style={{marginBottom: 12}}>
                                    <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                                        Rating (1-5) <span className="required">*</span>
                                        <span style={{fontWeight: 400, fontSize: '0.85em', color: '#64748b', marginLeft: 6}}>
                                            Required to approve
                                        </span>
                                    </label>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 0' }}>
                                        {[1, 2, 3, 4, 5].map((star) => {
                                            const active = Number(form.rating) >= star;
                                            return (
                                                <button
                                                    key={star}
                                                    type="button"
                                                    onClick={() => setForm((f) => ({ ...f, rating: String(star) }))}
                                                    aria-label={`Rate ${star} star${star > 1 ? 's' : ''}`}
                                                    style={{
                                                        background: 'transparent',
                                                        border: 'none',
                                                        padding: 2,
                                                        cursor: 'pointer',
                                                        transition: 'transform 0.12s ease',
                                                    }}
                                                >
                                                    <svg width="28" height="28" viewBox="0 0 24 24" fill={active ? '#f59e0b' : '#e2e8f0'} stroke={active ? '#d97706' : '#cbd5e1'} strokeWidth="1.5">
                                                        <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
                                                    </svg>
                                                </button>
                                            );
                                        })}
                                        {form.rating && (
                                            <span style={{ marginLeft: 8, fontSize: '13px', fontWeight: 700, color: '#b45309' }}>
                                                {form.rating} / 5 Stars
                                            </span>
                                        )}
                                    </div>
                                </div>
                                )}
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    marginTop: 12
                                }}>
                                    <p style={{margin: 0, fontSize: '0.85em', color: '#666'}}>
                                        {form.decision === 'approved'
                                            ? 'Approving creates a portfolio entry for the student.'
                                            : 'Requesting correction returns the task to the worker with your feedback.'}
                                    </p>
                                    <Button type="submit" variant="primary" disabled={saving}>
                                        {saving ? 'Submitting...' : 'Submit Review'}
                                    </Button>
                                </div>
                            </form>
                        </Card>
                    </div>
                )}
            </div>

            {cancellingModal && (
                <Modal
                    title="Cancel Assignment"
                    confirmText="Yes, Cancel"
                    confirmVariant="danger"
                    busy={cancelling}
                    onClose={closeCancelModal}
                    onConfirm={handleCancelConfirm}
                >
                    <p style={{margin: 0, textAlign: 'center'}}>
                        Are you sure you want to cancel this assignment? This cannot be undone.
                    </p>
                </Modal>
            )}
            {previewFile && (
                <div
                    role="presentation"
                    onClick={() => setPreviewFile(null)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        zIndex: 1100,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 24,
                        background: 'rgba(15, 23, 42, 0.78)',
                        cursor: 'zoom-out',
                    }}
                >
                    <img
                        src={`${import.meta.env.VITE_API_URL}/company/proof-files/${previewFile.id}`}
                        alt={previewFile.name}
                        onClick={(event) => event.stopPropagation()}
                        style={{
                            maxWidth: '92vw',
                            maxHeight: '88vh',
                            objectFit: 'contain',
                            borderRadius: 10,
                            boxShadow: '0 20px 40px rgba(0,0,0,0.35)',
                            background: '#fff',
                            cursor: 'default',
                        }}
                    />
                </div>
            )}
        </>
    );
}
