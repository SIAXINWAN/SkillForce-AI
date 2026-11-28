import {useCallback, useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Badge, Breadcrumbs, Button, Card, Modal, Table,
} from '../../components/ui';

const safeString = (val, fallback = '-') => {
    if (val == null) return fallback;
    if (typeof val === 'string' || typeof val === 'number') return String(val);
    return fallback;
};

const formatEmploymentType = (type) => {
    if (!type) return '-';
    return type.split('_').map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
};

const formatGradYear = (year) => {
    if (year == null) return '-';
    return String(year);
};

export default function WorkerDetailPage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const [worker, setWorker] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const [terminateModal, setTerminateModal] = useState(false);
    const [confirmText, setConfirmText] = useState('');
    const [reactivateModal, setReactivateModal] = useState(false);

    const load = useCallback(async () => {
        try {
            const res = await client.get(`/company/workers/${id}`);
            setWorker(res.data.data);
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

    const handleTerminate = async () => {
        if (confirmText !== 'confirm') {
            setError('Type "confirm" to terminate.');
            return;
        }
        setSaving(true);
        setError('');
        try {
            await client.patch(`/company/workers/${id}`, {status: 'inactive', availability: 'unavailable'});
            setNotice('Worker terminated.');
            setTerminateModal(false);
            setConfirmText('');
            load();
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    const handleReactivate = async () => {
        setSaving(true);
        setError('');
        try {
            await client.patch(`/company/workers/${id}`, {status: 'active', availability: 'available'});
            setNotice('Worker reactivated.');
            setReactivateModal(false);
            load();
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    const skills = Array.isArray(worker?.student?.skills)
        ? worker.student.skills
        : [];

    const formattedSkills = skills.length > 0
        ? skills.map((s, i) => (
            <span
                key={i}
                style={{
                    display: 'inline-block',
                    padding: '2px 8px',
                    background: '#e5e7e5',
                    borderRadius: 12,
                    fontSize: '0.8em',
                    marginRight: 6,
                    marginBottom: 4,
                }}
            >
                {safeString(s)}
            </span>
        ))
        : <span style={{color: '#666'}}>-</span>;

    if (loading) return <div style={{padding: 20}}>Loading worker...</div>;
    if (error) return <div style={{padding: 20, color: '#dc2626'}}>Error: {error}</div>;
    if (!worker) return <div style={{padding: 20}}>Worker not found.</div>;

    const canManageWorker = worker.status === 'active' || worker.status === 'inactive';
    const buttonText = worker.employment_type === 'contract'
        ? 'Terminate Contract'
        : 'Terminate Employment';

    const approvedAssignments = Array.isArray(worker.assignments)
        ? worker.assignments.filter((a) => a.status === 'approved')
        : [];

    return (
        <div style={{padding: 10, margin: '0 auto', fontSize: '1.05em'}}>
            <Breadcrumbs
                items={[
                    { label: 'Workers', to: '/company/workers' },
                    { label: safeString(worker.student?.name, `Worker #${worker.id}`) },
                ]}
            />
            <div style={{display: 'flex', alignItems: 'start', gap: 24, marginBottom: 20}}>
                <div style={{flex: 1, minWidth: 0}}>
                    <h1 style={{
                        margin: 0,
                        fontSize: '1.5rem',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                    }}>
                        Worker Detail - {safeString(worker.id)}: {safeString(worker.student?.name)}
                    </h1>
                    <p style={{margin: 4, fontSize: '0.9em', color: '#666'}}>
                        ID: {safeString(worker.id)} | Employment Type: {formatEmploymentType(worker.employment_type)}
                    </p>
                </div>
                <div style={{display: 'flex', alignItems: 'center', gap: 12}}>
                    <Badge status={safeString(worker.status, 'unknown')} size="lg"/>
                    <Badge status={safeString(worker.availability, 'unknown')} size="lg"/>
                </div>
            </div>

            <Alert type="success">{safeString(notice)}</Alert>
            <Alert>{safeString(error)}</Alert>

            <div style={{display: 'flex', gap: 20, flexWrap: 'wrap'}}>
                <div style={{flex: 3, minWidth: 280}}>
                    <Card title="Worker Information">
                        <p><strong>Email:</strong> {safeString(worker.student?.email)}</p>
                        <p><strong>Phone:</strong> {safeString(worker.student?.phone)}</p>
                        <p><strong>Institution:</strong> {safeString(worker.student?.institution)}</p>
                        <p><strong>Programme:</strong> {safeString(worker.student?.programme)}</p>
                        <p><strong>Skills:</strong></p>
                        <div style={{marginTop: 4}}>{formattedSkills}</div>
                        <p><strong>Start Date:</strong> {safeString(worker.start_date)}</p>
                        <p><strong>End Date:</strong> {safeString(worker.end_date)}</p>
                        <p><strong>Estimate Graduate At:</strong> {formatGradYear(worker.student?.graduation_year)}</p>
                        <p><strong>Active Assignments:</strong> {safeString(worker.active_assignments_count)}</p>
                        {canManageWorker && (
                            <div style={{marginTop: 16}}>
                                {worker.status === 'inactive' ? (
                                    <Button
                                        variant="secondary"
                                        size="sm"
                                        onClick={() => {
                                            setConfirmText('');
                                            setReactivateModal(true);
                                        }}
                                        disabled={saving}
                                    >
                                        Reactivate Worker
                                    </Button>
                                ) : (
                                    <Button
                                        variant="danger"
                                        size="sm"
                                        onClick={() => {
                                            setConfirmText('');
                                            setTerminateModal(true);
                                        }}
                                        disabled={saving}
                                    >
                                        {buttonText}
                                    </Button>
                                )}
                            </div>
                        )}
                    </Card>
                </div>

                <div style={{flex: 7, minWidth: 280}}>
                    <Card title="Approved Assignments">
                        {approvedAssignments.length === 0 ? (
                            <div style={{padding: 16, color: '#666', textAlign: 'center'}}>No approved assignments
                                yet.</div>
                        ) : (
                            <Table
                                columns={[
                                    {key: 'id', header: 'ID'},
                                    {key: 'title', header: 'Title'},
                                    {key: 'order', header: 'Order', render: (r) => safeString(r?.order?.title)},
                                    {
                                        key: 'status',
                                        header: 'Status',
                                        render: (r) => <Badge status={safeString(r?.status, 'unknown')}/>
                                    },
                                    {
                                        key: 'rating', header: 'Rating', render: (r) => {
                                            const reviews = Array.isArray(r.reviews) ? r.reviews : [];
                                            const latest = reviews.length > 0 ? reviews[reviews.length - 1] : null;
                                            return safeString(latest?.rating);
                                        }
                                    },
                                    {
                                        key: 'actions',
                                        header: 'Actions',
                                        render: (r) => (
                                            <Button size="sm" variant="secondary"
                                                    onClick={() => navigate(`/company/assignments/${safeString(r.id)}`)}>
                                                View
                                            </Button>
                                        ),
                                    },
                                ]}
                                rows={approvedAssignments}
                                emptyText="No approved assignments yet."
                            />
                        )}
                    </Card>
                </div>
            </div>

            {terminateModal && (
                <Modal
                    title="Terminate Worker"
                    confirmText="Yes, Terminate"
                    confirmVariant="danger"
                    busy={saving}
                    onClose={() => {
                        setTerminateModal(false);
                        setConfirmText('');
                    }}
                    onConfirm={handleTerminate}
                >
                    <div style={{marginBottom: 12}}>
                        <p style={{margin: 0, marginBottom: 8}}>
                            Are you sure you want to terminate this worker? This sets their status to inactive.
                        </p>
                        <input
                            type="text"
                            value={confirmText}
                            onChange={(e) => setConfirmText(e.target.value)}
                            placeholder='Type "confirm" to proceed'
                            style={{
                                width: '100%',
                                padding: 6,
                                border: '1px solid #ccc',
                                borderRadius: 4,
                                fontSize: '0.9em',
                            }}
                        />
                        {confirmText !== '' && confirmText !== 'confirm' && (
                            <p style={{margin: 4, fontSize: '0.8em', color: '#dc2626'}}>
                                Please type "confirm" to proceed.
                            </p>
                        )}
                    </div>
                </Modal>
            )}

            {reactivateModal && (
                <Modal
                    title="Reactivate Worker"
                    confirmText="Yes, Reactivate"
                    confirmVariant="success"
                    busy={saving}
                    onClose={() => {
                        setReactivateModal(false);
                        setConfirmText('');
                    }}
                    onConfirm={handleReactivate}
                >
                    <div style={{marginBottom: 12}}>
                        <p style={{margin: 0, marginBottom: 8}}>
                            Are you sure you want to reactivate this worker? This sets their status to active.
                        </p>
                        <input
                            type="text"
                            value={confirmText}
                            onChange={(e) => setConfirmText(e.target.value)}
                            placeholder='Type "confirm" to proceed'
                            style={{
                                width: '100%',
                                padding: 6,
                                border: '1px solid #ccc',
                                borderRadius: 4,
                                fontSize: '0.9em',
                            }}
                        />
                        {confirmText !== '' && confirmText !== 'confirm' && (
                            <p style={{margin: 4, fontSize: '0.8em', color: '#dc2626'}}>
                                Please type "confirm" to proceed.
                            </p>
                        )}
                    </div>
                </Modal>
            )}
        </div>
    );
}
