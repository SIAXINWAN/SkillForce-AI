import {useCallback, useEffect, useState} from 'react';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import { formatDateTime } from '../../utils/format';
import {
    Alert, Badge, Button, Card, Input, Modal, PageHeader, Pagination, Select, Table, Textarea,
} from '../../components/ui';

const DECISIONS = [
    {value: 'approved', label: 'Approved'},
    {value: 'correction_requested', label: 'Correction Requested'},
];

export default function ReviewQueuePage() {
    const [rows, setRows] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [reviewing, setReviewing] = useState(null);
    const [saving, setSaving] = useState(false);
    const [cancelling, setCancelling] = useState(null);
    const [form, setForm] = useState({decision: '', feedback: '', rating: ''});


    const load = useCallback(async () => {
        try {
            const res = await client.get('/company/reviews', {
                params: {page, search: searchText, status: statusFilter},
            });
            setRows(res.data.data.items);
            setPagination(res.data.data.pagination);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [page, searchText, statusFilter]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    const applyFilters = () => {
        setPage(1);
        setLoading(true);
        load();
    };

    const changePage = (p) => {
        setLoading(true);
        setPage(p);
    };

    const openReview = (assignment) => {
        setReviewing(assignment);
        setForm({decision: 'approved', feedback: '', rating: ''});
        setError('');
    };

    const closeReview = () => {
        setReviewing(null);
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
            setError('Decision is required.');
            return;
        }
        if (form.decision === 'approved' && (!form.rating || Number(form.rating) < 1 || Number(form.rating) > 5)) {
            setError('Rating 1-5 is required for approval.');
            return;
        }
        if (!form.feedback) {
            setError('Feedback is required.');
            return;
        }

        setSaving(true);
        setError('');
        try {
            const payload = {
                decision: form.decision,
                feedback: form.feedback,
            };
            if (form.decision === 'approved') {
                payload.rating = Number(form.rating);
            }

            const res = await client.post(`/company/assignments/${reviewing.id}/review`, payload);
            const decision = res.data.data?.review?.decision;
            if (decision === 'approved') {
                setNotice('Task approved. Portfolio creation needed.');
            } else {
                setNotice(res.data.message || 'Task reviewed.');
            }
            closeReview();
            load();
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    const cancelAssignment = async (id) => {
        if (!window.confirm('Cancel this assignment?')) return;
        try {
            setCancelling(id);
            await client.post(`/company/assignments/${id}/cancel`);
            setNotice('Assignment cancelled.');
            load();
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setCancelling(null);
        }
    };

    const columns = [
        {key: 'id', header: 'Task ID'},
        {key: 'title', header: 'Task'},
        {key: 'order', header: 'Client Order', render: (r) => r.order?.client_name ?? '-'},
        {key: 'worker', header: 'Student', render: (r) => r.worker?.student_name ?? '-'},
        {key: 'status', header: 'Status', render: (r) => <Badge status={r.status}/>},
        {key: 'progress_percent', header: 'Progress', render: (r) => `${r.progress_percent}%`},
            {
            key: 'actions',
            header: 'Actions',
            render: (r) => (
                <div style={{display: 'flex', gap: 4}}>
                    {r.status === 'submitted' ? (
                        <Button size="sm" variant="primary" onClick={() => openReview(r)}>Review</Button>
                    ) : null}
                    {['assigned', 'in_progress', 'needs_correction'].includes(r.status) ? (
                        <Button size="sm" variant="danger" onClick={() => cancelAssignment(r.id)} disabled={cancelling === r.id}>
                            {cancelling === r.id ? 'Cancelling...' : 'Cancel'}
                        </Button>
                    ) : null}
                </div>
            ),
        },
        {key: 'dispatch_date', header: 'Dispatched', render: (r) => r.dispatch_date ?? '-'},
        {key: 'submitted_at', header: 'Submitted', render: (r) => r.submitted_at ? formatDateTime(r.submitted_at) : '-'},
    ];

    return (
        <>
            <PageHeader title="Task Reviews"/>
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <Card>
                <form className="filter-bar" onSubmit={(e) => {
                    e.preventDefault();
                    applyFilters();
                }}>
                    <Input name="search" placeholder="Search by task title" value={searchText}
                           onChange={(e) => setSearchText(e.target.value)}/>
                    <Select name="status" value={statusFilter}
                            options={[
                                {value: '', label: 'All statuses'},
                                {value: 'submitted', label: 'Submitted'},
                                {value: 'needs_correction', label: 'Needs Correction'},
                                {value: 'approved', label: 'Approved'},
                            ]}
                            onChange={(e) => setStatusFilter(e.target.value)}/>
                    <Button type="submit">Filter</Button>
                </form>

                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table columns={columns} rows={rows}
                           emptyText="No submitted tasks for review. Check Client Orders page for assignments."/>
                )}
                <Pagination pagination={pagination} onPageChange={changePage}/>
            </Card>

            {reviewing && (
                <Modal
                    title={`Review: ${reviewing.title}`}
                    confirmText="Submit Review"
                    confirmVariant="primary"
                    busy={saving}
                    onClose={closeReview}
                    onConfirm={submitReview}
                >
                    <form onSubmit={(e) => {
                        e.preventDefault();
                        submitReview();
                    }}>
                        <div style={{marginBottom: 12}}>
                            <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                                Student Notes
                            </label>
                            <p style={{
                                margin: 0,
                                padding: 8,
                                background: '#f5f5f5',
                                borderRadius: 4,
                                fontSize: '0.9em',
                                color: '#333'
                            }}>
                                {reviewing.student_notes ?? '-'}
                            </p>
                        </div>
                        <div style={{marginBottom: 12}}>
                            <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                                Decision
                            </label>
                            <Select
                                name="decision"
                                value={form.decision}
                                onChange={handleFormChange}
                                options={DECISIONS}
                            />
                        </div>
                        <div style={{marginBottom: 12}}>
                            <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                                Feedback
                            </label>
                            <Textarea
                                name="feedback"
                                value={form.feedback}
                                onChange={handleFormChange}
                                placeholder="Write your feedback..."
                            />
                        </div>
                        <div style={{marginBottom: 12}}>
                            <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                                Rating (1-5) <span
                                style={{fontWeight: 400, fontSize: '0.9em'}}>Required if approved</span>
                            </label>
                            <Input
                                name="rating"
                                type="number"
                                min="1"
                                max="5"
                                value={form.decision === 'approved' ? form.rating : ''}
                                onChange={handleFormChange}
                                disabled={form.decision !== 'approved'}
                            />
                        </div>
                        <p style={{margin: 0, fontSize: '0.85em', color: '#666'}}>
                            Approving creates a portfolio entry for the student.
                        </p>
                    </form>
                </Modal>
            )}
        </>
    );
}