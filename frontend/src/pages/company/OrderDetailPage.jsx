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
            <div style={{display: 'flex', alignItems: 'start', gap: 24, marginBottom: 20}}>
                <div style={{flex: 1, minWidth: 0}}>
                    <h1 style={{margin: 0, fontSize: '1.5rem'}}>
                        Order Detail - {order.id}: {order.title}
                    </h1>
                </div>
                <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                    <Badge status={safeString(order.status, 'unknown')} size="md"/>
                    {canEdit && (
                        <Button variant="secondary" size="sm" onClick={() => navigate(`/company/orders/${id}/edit`)}>
                            Edit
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

            <div style={{display: 'flex', gap: 20, flexWrap: 'wrap'}}>
                <div style={{flex: 4, minWidth: 280}}>
                    <Card title="Order Information">
                        <p><strong>Client Name:</strong> {safeString(order.client_name)}</p>
                        <p><strong>Contact:</strong> {safeString(order.client_contact)}</p>
                        <p style={{wordBreak: 'break-word'}}><strong>Description:</strong> {safeString(order.description)}</p>
                        <p><strong>Location:</strong> {safeString(order.location)}</p>
                        <p><strong>Scheduled Date:</strong> {safeString(order.scheduled_date)}</p>
                        <p><strong>Deadline:</strong> {safeString(order.deadline)}</p>
                        <p><strong>Created At:</strong> {order.created_at ? formatDateTime(order.created_at) : '-'}</p>
                        <p><strong>Updated At:</strong> {order.updated_at ? formatDateTime(order.updated_at) : '-'}</p>
                    </Card>
                </div>

                <div style={{flex: 6, minWidth: 280}}>
                    <Card title="Assignments">
                        <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 12}}>
                            <Input name="search" placeholder="Search by assignment title" value={assignmentSearch}
                                   onChange={(e) => setAssignmentSearch(e.target.value)}
                                   style={{flex: 1, minWidth: 200}}/>
                            <Select name="status" value={assignmentStatusFilter}
                                    options={ASSIGNMENT_STATUS_FILTER}
                                    onChange={(e) => setAssignmentStatusFilter(e.target.value)}
                                    style={{flex: 1, minWidth: 150}}/>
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
                                ]}
                                rows={filteredAssignments}
                                emptyText="No assignments yet."
                                onRowClick={(r) => navigate(`/company/assignments/${r.id}`)}
                                />
                            </div>
                        )}
                        {canCreateAssignment && (
                            <div style={{marginTop: 12}}>
                                <Button variant="primary" size="sm"
                                        onClick={() => navigate(`/company/orders/${id}/assignments`)}>
                                    Create Assignment
                                </Button>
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
