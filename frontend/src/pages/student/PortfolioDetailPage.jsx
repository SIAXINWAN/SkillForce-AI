import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Button, Card, PageHeader,
} from '../../components/ui';
import StarRating from '../../components/ui/StarRating';
import { formatDateTime } from '../../utils/format';

export default function PortfolioDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [entry, setEntry] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            try {
                const res = await client.get(`/student/portfolio/${id}`);
                if (isMounted) {
                    setEntry(res.data.data);
                    setError('');
                }
            } catch (err) {
                if (isMounted) setError(parseApiError(err).message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        load();
        return () => { isMounted = false; };
    }, [id]);

    if (loading) return <div className="empty-state">Loading...</div>;
    if (!entry) return <div className="empty-state">Entry not found.</div>;

    return (
        <>
            <PageHeader title="Portfolio Entry" action={<Button onClick={() => navigate('/student/portfolio')} variant="secondary">Back</Button>}/>
            <Alert>{error}</Alert>

            <Card title="Entry Details">
                <p><strong>Title:</strong> {entry.title}</p>
                <p><strong>Description:</strong> {entry.description}</p>
                <p><strong>Rating:</strong> <StarRating rating={entry.rating} size={16} /></p>
                <p><strong>Feedback:</strong> {entry.feedback}</p>
                <p><strong>Completed At:</strong> {entry.completed_at ? formatDateTime(entry.completed_at) : '-'}</p>
                <p><strong>Company:</strong> {entry.company?.name ?? '-'}</p>
                <p><strong>Task:</strong> <Button variant="secondary" size="sm" onClick={() => navigate(`/student/tasks/${entry.order_assignment_id}`)}>View Task</Button></p>
            </Card>
        </>
    );
}