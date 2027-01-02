import {useCallback, useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Button, Card, Input, PageHeader, Select, Textarea,
} from '../../components/ui';

export default function AssignmentCreatePage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const [order, setOrder] = useState(null);
    const [workers, setWorkers] = useState([]);
    const [form, setForm] = useState({
        worker_id: '',
        title: '',
        details: '',
        dispatch_date: '',
        dispatch_notes: '',
    });
    const [loading, setLoading] = useState(true);
    const [workersLoading, setWorkersLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [positionFilter, setPositionFilter] = useState('');
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const loadOrder = useCallback(async () => {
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

    const loadWorkers = useCallback(async () => {
        try {
            const res = await client.get('/company/workers');
            const items = res.data.data.items || [];
            setWorkers(items);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setWorkersLoading(false);
        }
    }, []);

    useEffect(() => {
        loadOrder();
        loadWorkers();
    }, [loadOrder, loadWorkers]);

    useEffect(() => {
        if (workers.length > 0 && !form.worker_id && !positionFilter) {
            setForm((f) => ({...f, worker_id: workers[0].id}));
        }
    }, [workers, form.worker_id, positionFilter]);

    const filteredWorkers = workers.filter((worker) => (
        !positionFilter.trim()
        || (worker.position ?? '').toLowerCase().includes(positionFilter.trim().toLowerCase())
    ));

    const onChange = (e) => {
        setForm({...form, [e.target.name]: e.target.value});
    };

    const onPositionFilterChange = (e) => {
        const value = e.target.value;
        const normalizedFilter = value.trim().toLowerCase();
        const visibleWorkers = workers.filter((worker) => (
            !normalizedFilter || (worker.position ?? '').toLowerCase().includes(normalizedFilter)
        ));
        const selectedWorkerIsVisible = visibleWorkers.some(
            (worker) => String(worker.id) === String(form.worker_id),
        );

        setPositionFilter(value);
        if (!selectedWorkerIsVisible) {
            setForm((current) => ({...current, worker_id: visibleWorkers[0]?.id ?? ''}));
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setNotice('');
        
        if (!form.worker_id) {
            setError('Please select a worker.');
            setSaving(false);
            return;
        }
        if (!form.title) {
            setError('Title is required.');
            setSaving(false);
            return;
        }

        try {
            const payload = {
                worker_id: form.worker_id,
                title: form.title,
                details: form.details,
                dispatch_date: form.dispatch_date || null,
                dispatch_notes: form.dispatch_notes || null,
            };
            await client.post(`/company/orders/${id}/assignments`, payload);
            setNotice('Assignment created.');
            navigate(`/company/orders/${id}`);
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div className="empty-state">Loading order...</div>;
    if (workersLoading) return <div className="empty-state">Loading workers...</div>;
    if (!order) return <div className="empty-state">Order not found.</div>;

    return (
        <>
            <PageHeader
                title={`Create Assignment - Order ${order.id}: ${order.title}`}
                breadcrumbs={[
                    { label: 'Client Orders', to: '/company/orders' },
                    { label: order.title || `Order #${order.id}`, to: `/company/orders/${id}` },
                    { label: 'Create Assignment' },
                ]}
            />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <Card title="Create Assignment">
                <form onSubmit={handleSubmit}>
                    <div style={{ marginBottom: 14 }}>
                        <label style={{ display: 'block', marginBottom: 6, fontWeight: 600 }}>
                            Worker <span style={{ color: '#dc2626' }}>*</span>
                        </label>
                        {(() => {
                            const uniquePositions = Array.from(
                                new Set(workers.map((w) => (w.position || '').trim()).filter(Boolean))
                            );
                            const hasUnspecified = workers.some((w) => !(w.position || '').trim());
                            const positionOptions = [
                                { value: '', label: 'All Positions' },
                                ...uniquePositions.map((pos) => ({ value: pos, label: pos })),
                                ...(hasUnspecified ? [{ value: '__unspecified__', label: 'Unspecified / General' }] : []),
                            ];

                            const nextFilteredWorkers = workers.filter((w) => {
                                if (!positionFilter) return true;
                                if (positionFilter === '__unspecified__') return !(w.position || '').trim();
                                return (w.position || '').trim() === positionFilter;
                            });

                            const selectedWorker = workers.find((w) => String(w.id) === String(form.worker_id));

                            return (
                                <>
                                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                                        <div className="md:col-span-4">
                                            <Select
                                                name="position_filter"
                                                value={positionFilter}
                                                onChange={(e) => {
                                                    const nextPos = e.target.value;
                                                    setPositionFilter(nextPos);
                                                    const matched = workers.filter((w) => {
                                                        if (!nextPos) return true;
                                                        if (nextPos === '__unspecified__') return !(w.position || '').trim();
                                                        return (w.position || '').trim() === nextPos;
                                                    });
                                                    if (form.worker_id && !matched.some((w) => String(w.id) === String(form.worker_id))) {
                                                        setForm((f) => ({ ...f, worker_id: '' }));
                                                    }
                                                }}
                                                options={positionOptions}
                                            />
                                        </div>
                                        <div className="md:col-span-8">
                                            <Select
                                                name="worker_id"
                                                value={form.worker_id}
                                                onChange={onChange}
                                                required
                                                options={[
                                                    { value: '', label: 'Select worker...' },
                                                    ...nextFilteredWorkers.map((w) => {
                                                        const name = w.student?.name ?? w.student_name ?? '-';
                                                        const pos = w.position || 'General Worker';
                                                        const avail = w.availability === 'busy' ? 'Busy' : 'Available';
                                                        const activeCount = w.active_assignments_count ?? 0;
                                                        return {
                                                            value: w.id,
                                                            label: `${name} — ${pos} · ${avail} (${activeCount} active)`,
                                                        };
                                                    }),
                                                ]}
                                            />
                                        </div>
                                    </div>
                                </>
                            );
                        })()}
                    </div>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Title <span style={{color: '#dc2626'}}>*</span>
                        </label>
                        <Input
                            name="title"
                            value={form.title}
                            onChange={onChange}
                            required
                        />
                    </div>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Details
                        </label>
                        <Textarea
                            name="details"
                            value={form.details}
                            onChange={onChange}
                            placeholder="Describe the assignment details..."
                        />
                    </div>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Dispatch Date
                        </label>
                        <Input
                            name="dispatch_date"
                            type="date"
                            value={form.dispatch_date}
                            onChange={onChange}
                        />
                    </div>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Dispatch Notes
                        </label>
                        <Textarea
                            name="dispatch_notes"
                            value={form.dispatch_notes}
                            onChange={onChange}
                            placeholder="Dispatch notes for the worker..."
                        />
                    </div>
                    <div style={{marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 8}}>
                        <Button variant="secondary" onClick={() => navigate(`/company/orders/${id}`)}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary" disabled={saving}>
                            {saving ? 'Creating...' : 'Create Assignment'}
                        </Button>
                    </div>
                </form>
            </Card>
        </>
    );
}
