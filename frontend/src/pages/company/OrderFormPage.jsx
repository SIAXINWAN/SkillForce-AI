import {useEffect, useRef, useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {useLocation, useNavigate, useParams} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, Input, PageHeader, Textarea,
} from '../../components/ui';
import {formatDateTime} from '../../utils/format';

const safeString = (val, fallback = '-') => {
    if (val == null) return fallback;
    if (typeof val === 'string' || typeof val === 'number') return String(val);
    return fallback;
};

export default function OrderFormPage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    const isEdit = !!id;
    const initialOrder = location.state?.order;
    const {data: order, isLoading: orderLoading, error: orderError} = useQuery({
        queryKey: ['/company/orders/edit', id],
        queryFn: async () => (await client.get(`/company/orders/${id}/edit`)).data.data,
        enabled: isEdit,
        initialData: initialOrder,
    });
    const [form, setForm] = useState({
        client_name: '',
        client_contact: '',
        title: '',
        description: '',
        location: '',
        scheduled_date: '',
        deadline: '',
    });
    const formDirtyRef = useRef(false);
    const formOrderIdRef = useRef(null);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    useEffect(() => {
        if (!order) return;
        if (formOrderIdRef.current !== order.id || !formDirtyRef.current) {
            formOrderIdRef.current = order.id;
            formDirtyRef.current = false;
            setForm({
                client_name: order.client_name ?? '',
                client_contact: order.client_contact ?? '',
                title: order.title ?? '',
                description: order.description ?? '',
                location: order.location ?? '',
                scheduled_date: order.scheduled_date ?? '',
                deadline: order.deadline ?? '',
            });
        }
    }, [order]);

    const onChange = (e) => {
        formDirtyRef.current = true;
        setForm({...form, [e.target.name]: e.target.value});
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setNotice('');
        try {
            const payload = {
                client_name: form.client_name,
                client_contact: form.client_contact,
                title: form.title,
                description: form.description,
                location: form.location,
                scheduled_date: form.scheduled_date || null,
                deadline: form.deadline || null,
            };

            if (isEdit) {
                await client.put(`/company/orders/${id}`, payload);
                setNotice('Order updated.');
            } else {
                await client.post('/company/orders', payload);
                setNotice('Order created.');
            }

            navigate(isEdit ? `/company/orders/${id}` : '/company/orders');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    if (isEdit && orderLoading) return <div className="empty-state">Loading...</div>;

    return (
        <>
            <PageHeader
                title={isEdit ? `Edit Order - ${order.id}: ${order.title}` : 'Create Order'}
                breadcrumbs={
                    isEdit
                        ? [
                            { label: 'Client Orders', to: '/company/orders' },
                            { label: order.title || `Order #${order.id}`, to: `/company/orders/${id}` },
                            { label: 'Edit Order' },
                        ]
                        : [
                            { label: 'Client Orders', to: '/company/orders' },
                            { label: 'Create Order' },
                        ]
                }
            />
            <Alert type="success">{notice}</Alert>
            <Alert>{error || (orderError ? parseApiError(orderError).message : '')}</Alert>

            <Card title={isEdit ? 'Edit Order Details' : 'Create New Order'}>
                <form onSubmit={handleSubmit}>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Client Name <span style={{color: '#dc2626'}}>*</span>
                        </label>
                        <Input
                            name="client_name"
                            value={form.client_name}
                            onChange={onChange}
                            required
                        />
                    </div>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Client Contact
                        </label>
                        <Input
                            name="client_contact"
                            value={form.client_contact}
                            onChange={onChange}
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
                            Description
                        </label>
                        <Textarea
                            name="description"
                            value={form.description}
                            onChange={onChange}
                            placeholder="Describe the order requirements..."
                        />
                    </div>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Location
                        </label>
                        <Input
                            name="location"
                            value={form.location}
                            onChange={onChange}
                        />
                    </div>
                    <div style={{display: 'flex', gap: 12, flexWrap: 'wrap'}}>
                        <div style={{flex: 1, minWidth: 200, marginBottom: 12}}>
                            <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                                Scheduled Date
                            </label>
                            <Input
                                name="scheduled_date"
                                type="date"
                                value={form.scheduled_date}
                                onChange={onChange}
                            />
                        </div>
                        <div style={{flex: 1, minWidth: 200, marginBottom: 12}}>
                            <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                                Deadline
                            </label>
                            <Input
                                name="deadline"
                                type="date"
                                value={form.deadline}
                                onChange={onChange}
                            />
                        </div>
                    </div>
                    <div style={{marginTop: 20, display: 'flex', justifyContent: 'flex-end', gap: 8}}>
                        <Button variant="secondary" onClick={() => navigate(isEdit ? `/company/orders/${id}` : '/company/orders')}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary" disabled={saving}>
                            {saving ? 'Saving...' : isEdit ? 'Update Order' : 'Create Order'}
                        </Button>
                    </div>
                </form>
            </Card>

            {isEdit && order && (
                <div style={{marginTop: 16}}>
                    <Card title="Read-Only Info">
                        <p><strong>Status:</strong> <Badge status={safeString(order.status, 'unknown')}/></p>
                        <p><strong>Created At:</strong> {order.created_at ? formatDateTime(order.created_at) : '-'}</p>
                    </Card>
                </div>
            )}
        </>
    );
}
