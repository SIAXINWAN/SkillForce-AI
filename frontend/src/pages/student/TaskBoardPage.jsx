import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import usePagedList from '../../hooks/usePagedList';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, PageHeader, Pagination, Table,
} from '../../components/ui';

export default function TaskBoardPage() {
    const navigate = useNavigate();
    const list = usePagedList('/student/tasks', { status: '' });

    const columns = [
        { key: 'title', header: 'Task' },
        { key: 'order', header: 'Client Order', render: (r) => r.order?.client_name ?? '-' },
        { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
        { key: 'progress_percent', header: 'Progress', render: (r) => `${r.progress_percent}%` },
        {
            key: 'actions',
            header: 'Actions',
            render: (r) => (
                <Button size="sm" variant="primary" onClick={() => navigate(`/student/tasks/${r.id}`)}>View</Button>
            ),
        },
    ];

    return (
        <>
            <PageHeader title="My Tasks" />
            <Alert>{list.error}</Alert>
            <Card>
                {list.loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table columns={columns} rows={list.items} emptyText="No tasks assigned" />
                )}
                <Pagination pagination={list.pagination} onPageChange={list.changePage} />
            </Card>
        </>
    );
}