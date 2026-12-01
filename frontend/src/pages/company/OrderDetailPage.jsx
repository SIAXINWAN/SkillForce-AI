import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Badge, Breadcrumbs, Button, Card, DetailPageShell, Input, Modal, Select, Table,
} from '../../components/ui';
import { formatDateTime } from '../../utils/format';

const safeString = (val, fallback = '-') => {
    if (val == null || val === '') return fallback;
    if (typeof val === 'string' || typeof val === 'number') return String(val);
    return fallback;
};

const getInitials = (name) => {
    if (!name || name === '-') return '?';
    const parts = String(name).trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const ASSIGNMENT_STATUS_FILTER = [
    { value: '', label: 'All statuses' },
    { value: 'assigned', label: 'Assigned' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'submitted', label: 'Submitted' },
    { value: 'needs_correction', label: 'Needs Correction' },
    { value: 'approved', label: 'Approved' },
    { value: 'cancelled', label: 'Cancelled' },
];

export default function OrderDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data: order, isLoading, isError, error: queryError, refetch } = useQuery({
        queryKey: ['company-order', id],
        queryFn: async () => (await client.get(`/company/orders/${id}`)).data.data,
    });
    const [actionError, setActionError] = useState('');
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const [cancelModal, setCancelModal] = useState(false);
    const [deleteModal, setDeleteModal] = useState(false);
    const [assignmentSearch, setAssignmentSearch] = useState('');
    const [assignmentStatusFilter, setAssignmentStatusFilter] = useState('');

    const handleCancel = async () => {
        setSaving(true);
        setActionError('');
        try {
            await client.post(`/company/orders/${id}/cancel`);
            setNotice('Order cancelled.');
            setCancelModal(false);
            refetch();
        } catch (err) {
            setActionError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async () => {
        setSaving(true);
        setActionError('');
        try {
            await client.delete(`/company/orders/${id}`);
            setNotice('Order deleted.');
            setDeleteModal(false);
            navigate('/company/orders');
        } catch (err) {
            setActionError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    if (isLoading || isError || !order) return <DetailPageShell isLoading={isLoading} isError={isError || (!isLoading && !order)} error={isError ? parseApiError(queryError).message : 'Order not found.'} onRetry={refetch} />;

    const assignments = order.assignments || [];
    const filteredAssignments = assignments.filter((a) => {
        const matchesSearch = assignmentSearch === ''
            || a.title?.toLowerCase().includes(assignmentSearch.toLowerCase());
        const matchesStatus = assignmentStatusFilter === ''
            || a.status === assignmentStatusFilter;
        return matchesSearch && matchesStatus;
    });

    const totalAssignments = assignments.length;
    const approvedCount = assignments.filter((a) => a.status === 'approved').length;
    const pendingReviewCount = assignments.filter((a) => a.status === 'submitted').length;
    const overallProgress = totalAssignments > 0
        ? Math.round(assignments.reduce((sum, a) => sum + (Number(a.progress_percent) || 0), 0) / totalAssignments)
        : 0;

    const canEdit = order.status !== 'cancelled';
    const hasSubmittedOrApprovedAssignment = assignments.some(
        (a) => a.status === 'submitted' || a.status === 'approved' || a.status === 'needs_correction'
    );
    const canCancel = order.status !== 'cancelled' && order.status !== 'completed' && !hasSubmittedOrApprovedAssignment;
    const canDelete = order.status === 'cancelled';
    const canCreateAssignment = order.status !== 'cancelled';

    return (
        <div style={{ margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 18 }}>
            <Breadcrumbs
                items={[
                    { label: 'Client Orders', to: '/company/orders' },
                    { label: order.title || `Order #${order.id}` },
                ]}
            />

            {/* Top Header + Compact Metadata Summary */}
            <div
                style={{
                    background: '#ffffff',
                    border: '1px solid #e2e8f0',
                    borderRadius: 12,
                    padding: '18px 22px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 14,
                }}
            >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap', minWidth: 0 }}>
                        <h1 style={{ margin: 0, fontSize: '1.45rem', fontWeight: 700, color: '#0f172a' }}>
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
                        <Badge status={safeString(order.status, 'unknown')} size="md" />
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        {canEdit && (
                            <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => navigate(`/company/orders/${id}/edit`, {state: {order}})}
                            >
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                        <path d="M12 20h9" />
                                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                                    </svg>
                                    Edit
                                </span>
                            </Button>
                        )}
                        {canCancel && (
                            <button
                                type="button"
                                onClick={() => setCancelModal(true)}
                                style={{
                                    height: 32,
                                    padding: '0 12px',
                                    borderRadius: 6,
                                    fontSize: '13px',
                                    fontWeight: 500,
                                    background: '#ffffff',
                                    border: '1px solid #cbd5e1',
                                    color: '#475569',
                                    cursor: 'pointer',
                                    transition: 'color 0.15s ease, border-color 0.15s ease',
                                }}
                                onMouseEnter={(e) => {
                                    e.currentTarget.style.color = '#dc2626';
                                    e.currentTarget.style.borderColor = '#fca5a5';
                                }}
                                onMouseLeave={(e) => {
                                    e.currentTarget.style.color = '#475569';
                                    e.currentTarget.style.borderColor = '#cbd5e1';
                                }}
                            >
                                Cancel
                            </button>
                        )}
                        {canDelete && (
                            <Button variant="danger" size="sm" onClick={() => setDeleteModal(true)}>
                                Delete
                            </Button>
                        )}
                    </div>
                </div>

                {/* Compact Metadata Strip (hide empty N/A fields) */}
                {(() => {
                    const metaItems = [
                        { label: 'Client', value: order.client_name },
                        { label: 'Contact', value: order.client_contact },
                        { label: 'Location', value: order.location },
                        { label: 'Scheduled', value: order.scheduled_date },
                        { label: 'Deadline', value: order.deadline },
                    ].filter((item) => item.value != null && String(item.value).trim() !== '');

                    if (metaItems.length === 0) return null;

                    return (
                        <div
                            style={{
                                display: 'flex',
                                flexWrap: 'wrap',
                                alignItems: 'center',
                                gap: '8px 16px',
                                fontSize: '13px',
                                color: '#475569',
                                paddingTop: 10,
                                borderTop: '1px solid #f1f5f9',
                            }}
                        >
                            {metaItems.map((item, idx) => (
                                <span key={item.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 16 }}>
                                    {idx > 0 && <span style={{ color: '#cbd5e1' }}>·</span>}
                                    <span>
                                        <strong style={{ color: '#0f172a', fontWeight: 600 }}>{item.label}:</strong> {String(item.value)}
                                    </span>
                                </span>
                            ))}
                        </div>
                    );
                })()}

                {/* Optional Description */}
                {order.description && String(order.description).trim() !== '' && (
                    <div
                        style={{
                            fontSize: '13.5px',
                            color: '#334155',
                            lineHeight: 1.55,
                            background: '#f8fafc',
                            border: '1px solid #e2e8f0',
                            borderRadius: 8,
                            padding: '10px 14px',
                            whiteSpace: 'pre-wrap',
                            wordBreak: 'break-word',
                        }}
                    >
                        {order.description}
                    </div>
                )}

                {/* Restrained Integrated KPI Strip */}
                <div
                    style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                        gap: 12,
                        paddingTop: 14,
                        borderTop: '1px solid #e2e8f0',
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#64748b', flexShrink: 0 }} />
                        <span style={{ fontSize: 13, color: '#64748b' }}>Total</span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{totalAssignments}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#16a34a', flexShrink: 0 }} />
                        <span style={{ fontSize: 13, color: '#64748b' }}>Approved</span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{approvedCount}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#d97706', flexShrink: 0 }} />
                        <span style={{ fontSize: 13, color: '#64748b' }}>Pending Review</span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{pendingReviewCount}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#2563eb', flexShrink: 0 }} />
                        <span style={{ fontSize: 13, color: '#64748b' }}>Progress</span>
                        <span style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>{overallProgress}%</span>
                    </div>
                </div>
            </div>

            <Alert type="success">{notice}</Alert>
            <Alert>{actionError}</Alert>

            {/* Full-Width Assignments Workspace */}
            <Card>
                <div
                    style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 12,
                        flexWrap: 'wrap',
                        marginBottom: 16,
                    }}
                >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <h2 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>Assignments</h2>
                        <span
                            style={{
                                fontSize: 12,
                                fontWeight: 600,
                                padding: '2px 8px',
                                borderRadius: 999,
                                background: '#f1f5f9',
                                color: '#475569',
                            }}
                        >
                            {filteredAssignments.length}
                        </span>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                        <div style={{ position: 'relative', width: 240, display: 'flex', alignItems: 'center' }}>
                            <svg
                                width="15"
                                height="15"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="#64748b"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
                            >
                                <circle cx="11" cy="11" r="8" />
                                <line x1="21" y1="21" x2="16.65" y2="16.65" />
                            </svg>
                            <input
                                type="text"
                                name="search"
                                placeholder="Search by assignment title"
                                value={assignmentSearch}
                                onChange={(e) => setAssignmentSearch(e.target.value)}
                                style={{
                                    width: '100%',
                                    height: 38,
                                    boxSizing: 'border-box',
                                    margin: 0,
                                    borderRadius: 6,
                                    border: '1px solid #cbd5e1',
                                    padding: '0 12px 0 34px',
                                    fontSize: '13.5px',
                                    color: '#0f172a',
                                    background: '#ffffff',
                                    textAlign: 'left',
                                    outline: 'none',
                                }}
                            />
                        </div>
                        <select
                            name="status"
                            value={assignmentStatusFilter}
                            onChange={(e) => setAssignmentStatusFilter(e.target.value)}
                            style={{
                                width: 170,
                                height: 38,
                                boxSizing: 'border-box',
                                margin: 0,
                                borderRadius: 6,
                                border: '1px solid #cbd5e1',
                                padding: '0 10px',
                                fontSize: '13.5px',
                                color: '#0f172a',
                                background: '#ffffff',
                                outline: 'none',
                            }}
                        >
                            {ASSIGNMENT_STATUS_FILTER.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                </option>
                            ))}
                        </select>
                        {canCreateAssignment && (
                            <Button
                                variant="primary"
                                size="sm"
                                onClick={() => navigate(`/company/orders/${id}/assignments`)}
                                style={{
                                    height: 38,
                                    boxSizing: 'border-box',
                                    margin: 0,
                                    padding: '0 14px',
                                    borderRadius: 6,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    whiteSpace: 'nowrap',
                                }}
                            >
                                + Create Assignment
                            </Button>
                        )}
                    </div>
                </div>

                {filteredAssignments.length === 0 ? (
                    <div
                        style={{
                            padding: '36px 16px',
                            textAlign: 'center',
                            color: '#64748b',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            gap: 8,
                        }}
                    >
                        <svg
                            width="32"
                            height="32"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#94a3b8"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <rect x="3" y="4" width="18" height="16" rx="2" />
                            <path d="M8 9h8" />
                            <path d="M8 13h5" />
                        </svg>
                        <div style={{ fontSize: 14, fontWeight: 600, color: '#334155' }}>
                            {assignments.length === 0 ? 'No assignments yet' : 'No matching assignments'}
                        </div>
                        <div style={{ fontSize: 13, color: '#64748b' }}>
                            {assignments.length === 0
                                ? 'Create an assignment to assign work for this order.'
                                : 'Try adjusting your search or status filter.'}
                        </div>
                    </div>
                ) : (
                    <Table
                        columns={[
                            { key: 'id', header: 'ID' },
                            {
                                key: 'title',
                                header: 'Task Title',
                                render: (r) => <span style={{ fontWeight: 600, color: '#0f172a' }}>{safeString(r.title)}</span>,
                            },
                            {
                                key: 'worker',
                                header: 'Assigned Worker',
                                render: (r) => {
                                    const name = safeString(r.worker?.student_name, 'Unassigned');
                                    return (
                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                            <span
                                                style={{
                                                    width: 26,
                                                    height: 26,
                                                    borderRadius: '50%',
                                                    background: '#e0e7ff',
                                                    color: '#3730a3',
                                                    fontSize: 11,
                                                    fontWeight: 700,
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    flexShrink: 0,
                                                }}
                                            >
                                                {getInitials(name)}
                                            </span>
                                            <span>{name}</span>
                                        </div>
                                    );
                                },
                            },
                            {
                                key: 'status',
                                header: 'Status',
                                render: (r) => <Badge status={safeString(r.status, 'unknown')} size="md" />,
                            },
                            {
                                key: 'progress_percent',
                                header: 'Progress',
                                render: (r) => {
                                    const pct = Math.min(100, Math.max(0, Number(r.progress_percent) || 0));
                                    return (
                                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                                            <div style={{ width: 64, height: 6, background: '#e2e8f0', borderRadius: 999, overflow: 'hidden' }}>
                                                <div
                                                    style={{
                                                        width: `${pct}%`,
                                                        height: '100%',
                                                        background: pct >= 100 ? '#16a34a' : 'var(--color-primary, #2563eb)',
                                                        borderRadius: 999,
                                                    }}
                                                />
                                            </div>
                                            <span style={{ fontSize: 12.5, color: '#475569', fontWeight: 500 }}>{pct}%</span>
                                        </div>
                                    );
                                },
                            },
                            {
                                key: 'actions',
                                header: 'Actions',
                                render: (r) => (
                                    <Button
                                        size="sm"
                                        variant={r.status === 'submitted' ? 'primary' : 'secondary'}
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
                )}
            </Card>

            {/* Subtle Footer Timestamps */}
            <div
                style={{
                    display: 'flex',
                    justifyContent: 'flex-end',
                    gap: 16,
                    flexWrap: 'wrap',
                    fontSize: 12,
                    color: '#94a3b8',
                    padding: '0 4px 8px',
                }}
            >
                <span>Created: {order.created_at ? formatDateTime(order.created_at) : '-'}</span>
                {order.updated_at && order.updated_at !== order.created_at && (
                    <span>Updated: {formatDateTime(order.updated_at)}</span>
                )}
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
                    <p style={{ margin: 0, textAlign: 'center' }}>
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
                    <p style={{ margin: 0, textAlign: 'center' }}>
                        Are you sure you want to delete this cancelled order? This cannot be undone.
                    </p>
                </Modal>
            )}
        </div>
    );
}
