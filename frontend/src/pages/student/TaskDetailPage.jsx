import {useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, PageHeader,
} from '../../components/ui';
import ProgressLogPopup from './ProgressLogPopup';
import ProgressLogList from './ProgressLogList';
import {formatDateTime} from '../../utils/format';

export default function TaskDetailPage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice] = useState('');
    const [popupOpen, setPopupOpen] = useState(false);
    const [logsKey, setLogsKey] = useState(0);

    useEffect(() => {
        let isMounted = true;

        const fetchTask = async () => {
            try {
                const res = await client.get(`/student/tasks/${id}`);
                if (isMounted) {
                    setData(res.data.data);
                    setError('');
                }
            } catch (err) {
                if (isMounted) setError(parseApiError(err).message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        fetchTask();

        return () => {
            isMounted = false;
        };
    }, [id]);

    const handleLogCreated = () => {
        setPopupOpen(false);
        setLogsKey((k) => k + 1);
        client.get(`/student/tasks/${id}`)
            .then((res) => setData(res.data.data))
            .catch((err) => setError(parseApiError(err).message));
    };

    if (loading) return <div className="empty-state">Loading...</div>;
    if (!data) return <div className="empty-state">Task not found.</div>;

    const isLocked = data?.status === 'submitted' || data?.status === 'approved';

    return (
        <>
            <PageHeader title="Task Detail" action={<Button onClick={() => navigate(-1)}>Back</Button>}/>
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <div style={{display: 'flex', gap: 24, flexWrap: 'wrap'}}>
                <div style={{flex: 1, minWidth: 280}}>
                    <Card title="Task Information">
                        <p><strong>Task ID:</strong> {data.id}</p>
                        <p><strong>Title:</strong> {data.title}</p>
                        <p><strong>Order:</strong> {data.order?.title ?? '-'} ({data.order?.client_name ?? '-'})</p>
                        <p><strong>Status:</strong> <Badge status={data.status}/></p>
                        <p><strong>Progress:</strong> {data.progress_percent}%</p>
                        <p><strong>Dispatch Date:</strong> {data.dispatch_date ?? '-'}</p>
                        {data.submitted_at ? (
                            <p><strong>Submitted At:</strong> {formatDateTime(data.submitted_at)}</p>
                        ) : null}
                        <p><strong>Dispatch Notes:</strong> {data.dispatch_notes ?? '-'}</p>
                        <p style={{wordBreak: 'break-word', overflowWrap: 'break-word'}}><strong>Student
                            Notes:</strong> {data.student_notes ?? '-'}</p>
                    </Card>
                </div>

                <div style={{flex: 1, minWidth: 280}}>
                    <Card title="Review History">
                        {data.reviews && data.reviews.length > 0 ? (
                            <table style={{width: '100%', borderCollapse: 'collapse'}}>
                                <thead>
                                <tr>
                                    <th style={{
                                        textAlign: 'left',
                                        padding: 8,
                                        borderBottom: '1px solid #ddd'
                                    }}>Decision
                                    </th>
                                    <th style={{
                                        textAlign: 'left',
                                        padding: 8,
                                        borderBottom: '1px solid #ddd'
                                    }}>Feedback
                                    </th>
                                    <th style={{
                                        textAlign: 'left',
                                        padding: 8,
                                        borderBottom: '1px solid #ddd'
                                    }}>Rating
                                    </th>
                                    <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Reviewed
                                        At
                                    </th>
                                </tr>
                                </thead>
                                <tbody>
                                {data.reviews.map((r) => (
                                    <tr key={r.id}>
                                        <td style={{padding: 8, borderBottom: '1px solid #ddd'}}><Badge
                                            status={r.decision}/></td>
                                        <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{r.feedback}</td>
                                        <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{r.rating ?? '-'}</td>
                                        <td style={{
                                            padding: 8,
                                            borderBottom: '1px solid #ddd'
                                        }}>{r.reviewed_at ? formatDateTime(r.reviewed_at) : '-'}</td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="empty-state">No reviews yet.</div>
                        )}
                    </Card>
                </div>
            </div>

            <div style={{height: 16}}/>

            <div style={{display: 'flex', gap: 24, flexWrap: 'wrap'}}>
                <div style={{flex: 1, minWidth: 280}}>
                    <ProgressLogList assignmentId={id} isStudent key={logsKey}/>
                </div>

                <div style={{flex: 0, minWidth: 200, maxWidth: 260}}>
                    <Card title="Actions">
                        <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                            <Button variant="secondary" onClick={() => navigate(`/student/tasks/${id}/submit`)}
                                    disabled={isLocked}>
                                Submit Work
                            </Button>
                            <Button variant="primary" onClick={() => setPopupOpen(true)}>
                                Add Progress Logs
                            </Button>
                        </div>
                    </Card>
                </div>
            </div>

            {popupOpen && (
                <ProgressLogPopup
                    assignmentId={id}
                    isOpen={popupOpen}
                    onClose={() => setPopupOpen(false)}
                    onLogCreated={handleLogCreated}
                />
            )}
        </>
    );
}