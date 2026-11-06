import {useCallback, useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {Alert, Badge, Button, Card, PageHeader} from '../../components/ui';

export default function WorkerListPage() {
    const [workers, setWorkers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const load = useCallback(async () => {
        try {
            const res = await client.get('/company/workers');
            setWorkers(res.data.data.items || []);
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
            <PageHeader title="Workers"/>
            <Alert>{error}</Alert>

            <Card>
                {workers.length === 0 ? (
                    <div className="empty-state">No workers yet.</div>
                ) : (
                    <table style={{width: '100%', borderCollapse: 'collapse'}}>
                        <thead>
                        <tr>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Worker ID</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Student Name
                            </th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Status</th>
                            <th style={{
                                textAlign: 'left',
                                padding: 8,
                                borderBottom: '1px solid #ddd'
                            }}>Availability
                            </th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Actions</th>
                        </tr>
                        </thead>
                        <tbody>
                        {workers.map((w) => (
                            <tr key={w.id}>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{w.id}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{w.student_name ?? '-'}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}><Badge
                                    status={w.status ?? 'unknown'}/></td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{w.availability ?? '-'}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>
                                    <Button size="sm" variant="primary"
                                            onClick={() => navigate(`/company/workers/${w.id}`)}>View</Button>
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