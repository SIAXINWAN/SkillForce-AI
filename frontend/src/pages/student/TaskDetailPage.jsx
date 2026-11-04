import {useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, Input, PageHeader, Table,
} from '../../components/ui';
import { formatDateTime } from '../../utils/format';

export default function TaskDetailPage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [saving, setSaving] = useState(false);
    const [progress, setProgress] = useState('');

    useEffect(() => {
        let isMounted = true;

        const fetchTask = async () => {
            try {
                const res = await client.get(`/student/tasks/${id}`);
                if (isMounted) {
                    setData(res.data.data);
                    setProgress(res.data.data.progress_percent || '');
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

    const updateProgress = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        try {
            const res = await client.patch(`/student/tasks/${id}/progress`, {
                progress_percent: Number(progress),
            });
            setNotice('Progress updated.');
            setData(res.data.data);
            setProgress(res.data.data.progress_percent || '');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    const isLocked = data?.status === 'submitted' || data?.status === 'approved';

    if (loading) return <div className="empty-state">Loading...</div>;
    if (!data) return <div className="empty-state">Task not found.</div>;

    return (
        <>
            <PageHeader title="Task Detail" action={<Button onClick={() => navigate(-1)}>Back</Button>}/>
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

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
                <p><strong>Submitted At:</strong> {formatDateTime(data.submitted_at)}</p>
                <p><strong>Student Notes:</strong> {data.student_notes ?? '-'}</p>
            </Card>

            <div style={{height: 16}}/>

            {data.status !== 'submitted' && data.status !== 'approved' ? (
                <div style={{textAlign: 'right'}}>
                    <Button variant="primary" onClick={() => navigate(`/student/tasks/${id}/submit`)}>
                        Submit Work
                    </Button>
                </div>
            ) : null}

            <div style={{height: 16}}/>

            <Card title="Update Progress">
                {isLocked ? (
                    <div className="empty-state">
                        This task has already been submitted. Progress can no longer be updated.
                    </div>
                ) : (
                    <form onSubmit={updateProgress}>
                        <Input
                            label="Progress (%)"
                            name="progress_percent"
                            type="number"
                            min="0"
                            max="100"
                            required
                            value={progress}
                            onChange={(e) => setProgress(e.target.value)}
                        />
                        <div className="form-actions">
                            <Button type="submit" variant="primary" disabled={saving}>
                                {saving ? 'Saving...' : 'Update'}
                            </Button>
                        </div>
                    </form>
                )}
            </Card>

            <div style={{height: 16}}/>

            <Card title="Review History">
                {data.reviews && data.reviews.length > 0 ? (
                    <Table
                        columns={[
                            {key: 'decision', header: 'Decision', render: (r) => <Badge status={r.decision}/>},
                            {key: 'feedback', header: 'Feedback'},
                            {key: 'rating', header: 'Rating', render: (r) => (r.rating ?? '-')},
                            {key: 'reviewed_at', header: 'Reviewed At'},
                        ]}
                        rows={data.reviews}
                        emptyText="No reviews yet."
                    />
                ) : (
                    <div className="empty-state">No reviews yet.</div>
                )}
            </Card>
        </>
    );
}