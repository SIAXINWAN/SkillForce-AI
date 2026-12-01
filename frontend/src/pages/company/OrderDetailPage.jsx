import {useCallback, useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Badge, Breadcrumbs, Button, Card, Input, Modal, Select, Table,
} from '../../components/ui';
import {formatDateTime} from '../../utils/format';

const safeString = (val, fallback = '-') => {
    if (val == null) return fallback;
    if (typeof val === 'string' || typeof val === 'number') return String(val);
    return fallback;
};

const ASSIGNMENT_STATUS_FILTER = [
    {value: '', label: 'All statuses'},
    {value: 'assigned', label: 'Assigned'},
    {value: 'in_progress', label: 'In Progress'},
    {value: 'submitted', label: 'Submitted'},
    {value: 'needs_correction', label: 'Needs Correction'},
    {value: 'approved', label: 'Approved'},
    {value: 'cancelled', label: 'Cancelled'},
];

export default function OrderDetailPage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const [cancelModal, setCancelModal] = useState(false);
    const [deleteModal, setDeleteModal] = useState(false);
    const [assignmentSearch, setAssignmentSearch] = useState('');
    const [assignmentStatusFilter, setAssignmentStatusFilter] = useState('');

    const load = useCallback(async () => {
        try {
            const res = await client.get(`/company/orders/${id}`);
            setOrder(res.data.data);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    const handleCancel = async () => {
        setSaving(true);
        setError('');
        try {
            await client.post(`/company/orders/${id}/cancel`);
            setNotice('Order cancelled.');
            setCancelModal(false);
            load();
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        setSaving(true);
        setError('');
        try {
            await client.delete(`/company/orders/${id}`);
            setNotice('Order deleted.');
            setDeleteModal(false);
            navigate('/company/orders');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div style={{padding: 20}}>Loading order...</div>;
    if (error) return <div style={{padding: 20, color: '#dc2626'}}>Error: {error}</div>;
    if (!order) return <div style={{padding: 20}}>Order not found.</div>;

    const filteredAssignments = (order.assignments || []).filter((a) => {
        const matchesSearch = assignmentSearch === ''
            || a.title?.toLowerCase().includes(assignmentSearch.toLowerCase());
        const matchesStatus = assignmentStatusFilter === ''
            || a.status === assignmentStatusFilter;
        return matchesSearch && matchesStatus;
    });

    const canEdit = order.status !== 'cancelled';
    const hasSubmittedOrApprovedAssignment = order.assignments?.some(
        (a) => a.status === 'submitted' || a.status === 'approved' || a.status === 'needs_correction'
    );
    const canCancel = order.status !== 'cancelled' && order.status !== 'completed' && !hasSubmittedOrApprovedAssignment;
    const canDelete = order.status === 'cancelled';
    const canCreateAssignment = order.status !== 'cancelled';

    return (
        <div style={{margin: '0 auto', fontSize: '1.05em'}}>
            <Breadcrumbs
                items={[
                    { label: 'Client Orders', to: '/company/orders' },
                    { label: order.title || `Order #${order.id}` },
                ]}
            />
            <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 24, marginBottom: 20, flexWrap: 'wrap'}}>
                <div style={{flex: 1, minWidth: 0, display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap'}}>
                    <h1 style={{margin: 0, fontSize: '1.5rem', color: '#0f172a'}}>
                        {order.title}
                    </h1>
                    <span
                        style={{
                            fontSize: '0.8rem',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: 6,
                            background: '#f1f5f9',
                            color: '#475569',
                            border: '1px solid #cbd5e1',
                        }}
                    >
                        #{order.id}
                    </span>
                </div>
                <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                    <Badge status={safeString(order.status, 'unknown')} size="md"/>
                    {canEdit && (
                        <Button variant="secondary" size="sm" onClick={() => navigate(`/company/orders/${id}/edit`, {state: {order}})}>
                            <span style={{display: 'inline-flex', alignItems: 'center', gap: 6}}>
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M12 20h9" />
                                    <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                                </svg>
                                Edit
                            </span>
                        </Button>
                    )}
                    {canCancel && (
                        <Button variant="danger" size="sm" onClick={() => setCancelModal(true)}>
                            Cancel
                        </Button>
                    )}
                    {canDelete && (
                        <Button variant="danger" size="sm" onClick={() => setDeleteModal(true)}>
                            Delete
                        </Button>
                    )}
                </div>
            </div>

            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <div style={{display: 'flex', gap: 20, flexWrap: 'wrap', alignItems: 'flex-start'}}>
                <div style={{flex: 4, minWidth: 280}}>
                    <Card title="Order Information">
                        <div style={{display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px 20px'}}>
                            <div>
                                <div style={{fontSize: 12, color: '#64748b', marginBottom: 4}}>Client Name</div>
                                <div style={{fontSize: 14, color: '#0f172a', fontWeight: 500}}>{safeString(order.client_name)}</div>
                            </div>
                            <div>
                                <div style={{fontSize: 12, color: '#64748b', marginBottom: 4}}>Contact</div>
                                <div style={{fontSize: 14, color: '#0f172a', fontWeight: 500}}>{safeString(order.client_contact)}</div>
                            </div>
                            <div>
                                <div style={{fontSize: 12, color: '#64748b', marginBottom: 4}}>Location</div>
                                <div style={{fontSize: 14, color: '#0f172a', fontWeight: 500}}>{safeString(order.location)}</div>
                            </div>
                            <div>
                                <div style={{fontSize: 12, color: '#64748b', marginBottom: 4}}>Scheduled Date</div>
                                <div style={{fontSize: 14, color: '#0f172a', fontWeight: 500}}>{safeString(order.scheduled_date)}</div>
                            </div>
                            <div>
                                <div style={{fontSize: 12, color: '#64748b', marginBottom: 4}}>Deadline</div>
                                <div style={{fontSize: 14, color: '#0f172a', fontWeight: 500}}>{safeString(order.deadline)}</div>
                            </div>
                            <div>
                                <div style={{fontSize: 12, color: '#64748b', marginBottom: 4}}>Created At</div>
                                <div style={{fontSize: 14, color: '#0f172a', fontWeight: 500}}>{order.created_at ? formatDateTime(order.created_at) : '-'}</div>
                            </div>
                            <div>
                                <div style={{fontSize: 12, color: '#64748b', marginBottom: 4}}>Updated At</div>
                                <div style={{fontSize: 14, color: '#0f172a', fontWeight: 500}}>{order.updated_at ? formatDateTime(order.updated_at) : '-'}</div>
                            </div>
                            <div style={{gridColumn: '1 / -1'}}>
                                <div style={{fontSize: 12, color: '#64748b', marginBottom: 6}}>Description</div>
                                <div
                                    style={{
                                        fontSize: 14,
                                        color: '#0f172a',
                                        lineHeight: 1.55,
                                        background: '#f8fafc',
                                        border: '1px solid #e2e8f0',
                                        borderRadius: 8,
                                        padding: '10px 12px',
                                        whiteSpace: 'pre-wrap',
                                        wordBreak: 'break-word',
                                    }}
                                >
                                    {safeString(order.description)}
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>

                <div style={{flex: 6, minWidth: 280}}>
                    <Card>
                        <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginBottom: 14}}>
                            <h2 style={{margin: 0, fontSize: '1.1rem', color: '#0f172a'}}>Assignments</h2>
                            {canCreateAssignment && (
                                <Button
                                    variant="primary"
                                    size="sm"
                                    onClick={() => navigate(`/company/orders/${id}/assignments`)}
                                >
                                    + Create Assignment
                                </Button>
                            )}
                        </div>
                        <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center'}}>
                            <div style={{position: 'relative', flex: 1, minWidth: 200}}>
                                <svg
                                    width="15"
                                    height="15"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="#64748b"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    style={{position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none'}}
                                >
                                    <circle cx="11" cy="11" r="8" />
                                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                                </svg>
                                <Input
                                    name="search"
                                    placeholder="Search by assignment title"
                                    value={assignmentSearch}
                                    onChange={(e) => setAssignmentSearch(e.target.value)}
                                    style={{width: '100%', height: 38, borderRadius: 6, paddingLeft: 32}}
                                />
                            </div>
                            <Select
                                name="status"
                                value={assignmentStatusFilter}
                                options={ASSIGNMENT_STATUS_FILTER}
                                onChange={(e) => setAssignmentStatusFilter(e.target.value)}
                                style={{flex: 1, minWidth: 150, height: 38, borderRadius: 6}}
                            />
                        </div>
                        {filteredAssignments.length === 0 ? (
                            <div style={{padding: 16, color: '#666', textAlign: 'center'}}>No assignments yet.</div>
                        ) : (
                            <div style={{fontSize: '1.1em'}}>
                                <Table
                                    columns={[
                                        {key: 'id', header: 'ID'},
                                        {key: 'title', header: 'Title'},
                                        {key: 'worker', header: 'Worker', render: (r) => safeString(r.worker?.student_name)},
                                        {key: 'status', header: 'Status', render: (r) => <Badge status={safeString(r.status, 'unknown')} size="md"/>},
                                        {key: 'progress_percent', header: 'Progress', render: (r) => `${safeString(r.progress_percent)}%`},
                                        {
                                            key: 'actions',
                                            header: 'Actions',
                                            render: (r) => (
                                                <Button
                                                    size="sm"
                                                    variant="secondary"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        navigate(`/company/assignments/${r.id}`);
                                                    }}
                                                >
                                                    {r.status === 'submitted' ? 'Review' : 'View'}
                                                </Button>
                                            ),
                                        },
                                    ]}
                                    rows={filteredAssignments}
                                    emptyText="No assignments yet."
                                    onRowClick={(r) => navigate(`/company/assignments/${r.id}`)}
                                />
                            </div>
                        )}
                    </Card>
                </div>
            </div>

            {cancelModal && (
                <Modal
                    title="Cancel Order"
                    confirmText="Yes, Cancel"
                    confirmVariant="danger"
                    busy={saving}
                    onClose={() => setCancelModal(false)}
                    onConfirm={handleCancel}
                >
                    <p style={{margin: 0, textAlign: 'center'}}>
                        Are you sure you want to cancel this order? All cancellable assignments will also be cancelled.
                    </p>
                </Modal>
            )}

            {deleteModal && (
                <Modal
                    title="Delete Order"
                    confirmText="Yes, Delete"
                    confirmVariant="danger"
                    busy={saving}
                    onClose={() => setDeleteModal(false)}
                    onConfirm={handleDelete}
                >
                    <p style={{margin: 0, textAlign: 'center'}}>
                        Are you sure you want to delete this cancelled order? This cannot be undone.
                    </p>
                </Modal>
            )}
        </div>
    );
}
