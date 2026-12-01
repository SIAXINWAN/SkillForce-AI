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
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadOrder();
        loadWorkers();
    }, [loadOrder, loadWorkers]);

    useEffect(() => {
        if (workers.length > 0 && !form.worker_id) {
            // eslint-disable-next-line react-hooks/set-state-in-effect
            setForm((f) => ({...f, worker_id: workers[0].id}));
        }
    }, [workers, form.worker_id]);

    const onChange = (e) => {
        setForm({...form, [e.target.name]: e.target.value});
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
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Worker <span style={{color: '#dc2626'}}>*</span>
                        </label>
                        <Select
                            name="worker_id"
                            value={form.worker_id}
                            onChange={onChange}
                            required
                            options={[
                                { value: '', label: 'Select worker...' },
                                ...workers.map((w) => ({
                                    value: w.id,
                                    label: w.student?.name ?? w.student_name ?? '-',
                                })),
                            ]}
                        />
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
                    <div style={{marginTop: 20, display: 'flex', gap: 8}}>
                        <Button type="submit" variant="primary" disabled={saving}>
                            {saving ? 'Creating...' : 'Create Assignment'}
                        </Button>
                        <Button variant="secondary" onClick={() => navigate(`/company/orders/${id}`)}>
                            Cancel
                        </Button>
                    </div>
                </form>
            </Card>
        </>
    );
}
