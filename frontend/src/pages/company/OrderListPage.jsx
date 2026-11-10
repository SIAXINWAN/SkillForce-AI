import {useCallback, useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {Alert, Badge, Button, Card, PageHeader} from '../../components/ui';

export default function OrderListPage() {
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const load = useCallback(async () => {
        try {
            const res = await client.get('/company/orders');
            setOrders(res.data.data.items || []);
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

    if (loading) return <div className="empty-state">Loading...</div>;
    if (error) return <div className="empty-state">{error}</div>;

    return (
        <>
            <PageHeader title="Client Orders"/>
            <Alert>{error}</Alert>

            <Card>
                {orders.length === 0 ? (
                    <div className="empty-state">No client orders yet.</div>
                ) : (
                    <table style={{width: '100%', borderCollapse: 'collapse'}}>
                        <thead>
                        <tr>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Order ID</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Title</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Client</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Status</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Actions</th>
                        </tr>
                        </thead>
                        <tbody>
                        {orders.map((o) => (
                            <tr key={o.id}>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{o.id}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{o.title}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{o.client_name}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}><Badge status={o.status ?? 'unknown'}/></td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>
                                    <Button size="sm" variant="primary"
                                            onClick={() => navigate(`/company/orders/${o.id}`)}>View</Button>
                                </td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                )}
            </Card>
        </>
    );
}