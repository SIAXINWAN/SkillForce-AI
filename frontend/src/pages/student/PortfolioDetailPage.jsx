import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Button, Card, DetailPageShell, PageHeader,
} from '../../components/ui';
import StarRating from '../../components/ui/StarRating';
import { formatDateTime } from '../../utils/format';

export default function PortfolioDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data: entry, isLoading: loading, error: queryError, refetch } = useQuery({
        queryKey: ['student-portfolio-entry', id],
        queryFn: async () => (await client.get(`/student/portfolio/${id}`)).data.data,
    });
    const error = queryError ? parseApiError(queryError).message : '';

    if (loading || queryError || !entry) return <DetailPageShell isLoading={loading} isError={Boolean(queryError) || (!loading && !entry)} error={error || 'Entry not found.'} onRetry={refetch} />;

    return (
        <>
            <PageHeader
                title="Portfolio Entry"
                breadcrumbs={[
                    { label: 'Digital Portfolio', to: '/student/portfolio' },
                    { label: entry.title || 'Portfolio Entry' },
                ]}
            />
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
