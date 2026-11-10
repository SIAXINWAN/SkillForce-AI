import {useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, PageHeader, Textarea,
} from '../../components/ui';
import { formatDateTime } from '../../utils/format';

export default function TaskSubmitPage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [notes, setNotes] = useState('');
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const fetchTask = async () => {
            try {
                const res = await client.get(`/student/tasks/${id}`);
                if (isMounted) {
                    setData(res.data.data);
                    setNotes(res.data.data.student_notes || '');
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

    const submitTask = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setNotice('');
        try {
            const res = await client.post(`/student/tasks/${id}/submit`, {
                student_notes: notes,
            });
            setNotice('Task submitted.');
            setData(res.data.data);
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    const goBack = () => {
        navigate('/student/tasks');
    };

    if (loading) return <div className="empty-state">Loading...</div>;
    if (!data) return <div className="empty-state">Task not found.</div>;

    const alreadySubmitted = data.status === 'submitted' || data.status === 'approved';
    const isWorkerInactive = data?.worker?.status === 'inactive';

    return (
        <>
            <PageHeader title="Submit Work" action={<Button onClick={goBack}>Back</Button>}/>
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <Card title="Task Information">
                <p><strong>Task ID:</strong> {data.id}</p>
                <p><strong>Title:</strong> {data.title}</p>
                <p><strong>Order:</strong> {data.order?.title ?? '-'} ({data.order?.client_name ?? '-'})</p>
                <p><strong>Status:</strong> <Badge status={data.status}/></p>
                <p><strong>Progress:</strong> {data.progress_percent}%</p>
                <p><strong>Dispatch Date:</strong> {data.dispatch_date ?? '-'}</p>
                {data.submitted_at && (
                    <p><strong>Submitted At:</strong> {formatDateTime(data.submitted_at)}</p>
                )}
            </Card>

            <div style={{height: 16}}/>

            {isWorkerInactive ? (
                <Card title="Worker Terminated">
                    <div className="empty-state">
                        This worker has been terminated. You cannot submit work.
                    </div>
                    <div style={{textAlign: 'right', marginTop: 12}}>
                        <Button variant="primary" onClick={() => navigate(`/student/tasks/${id}`)}>
                            View Task
                        </Button>
                    </div>
                </Card>
            ) : alreadySubmitted ? (
                <Card title="Already Submitted">
                    <div className="empty-state">
                        This task has already been submitted. You cannot submit again.
                    </div>
                    <div style={{textAlign: 'right', marginTop: 12}}>
                        <Button variant="primary" onClick={() => navigate(`/student/tasks/${id}`)}>
                            View Task
                        </Button>
                    </div>
                </Card>
            ) : (
                <Card title="Submit Your Work">
                    <p>Current progress: <strong>{data.progress_percent}%</strong>. Submitting will set status to <em>submitted</em>.</p>
                    {data.progress_percent < 100 ? (
                        <Alert type="warning">
                            Progress must be 100% before submitting. Update progress on the task detail page first.
                        </Alert>
                    ) : null}
                    <Textarea
                        label="Student Notes"
                        name="student_notes"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Add notes about your work (optional)..."
                    />
                    <div className="form-actions">
                        <Button type="button" variant="secondary" onClick={goBack} disabled={saving}>
                            Cancel
                        </Button>
                        <Button type="submit" variant="primary" onClick={submitTask} disabled={saving || data.progress_percent < 100}>
                            {saving ? 'Submitting...' : 'Submit Work'}
                        </Button>
                    </div>
                </Card>
            )}

            <div style={{height: 16}}/>
            <Button variant="secondary" onClick={goBack}>Back to Task Board</Button>
        </>
    );
}