import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import usePagedList from '../../hooks/usePagedList';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, PageHeader, Pagination, Select, Table,
} from '../../components/ui';

const TASK_STATUS_FILTER = [
    {value: '', label: 'All statuses'},
    {value: 'assigned', label: 'Assigned'},
    {value: 'in_progress', label: 'In Progress'},
    {value: 'submitted', label: 'Submitted'},
    {value: 'needs_correction', label: 'Needs Correction'},
    {value: 'approved', label: 'Approved'},
    {value: 'cancelled', label: 'Cancelled'},
];

export default function TaskBoardPage() {
    const navigate = useNavigate();
    const list = usePagedList('/student/tasks', {status: ''});
    const [error, setError] = useState('');

    const removeTask = async (id) => {
        if (!window.confirm('Remove this cancelled task?')) return;
        try {
            await client.delete(`/student/tasks/${id}`);
            list.reload();
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    const applyStatusFilter = (value) => {
        list.updateFilters({status: value});
    };

    const columns = [
        {key: 'id', header: 'Task ID'},
        {key: 'title', header: 'Task'},
        {key: 'order', header: 'Client Order', render: (r) => r.order?.client_name ?? '-'},
        {key: 'status', header: 'Status', render: (r) => <Badge status={r.status}/>},
        {
            key: 'progress_percent',
            header: 'Progress',
            render: (r) => r.status === 'cancelled' ? '-' : `${r.progress_percent}%`
        },
        {
            key: 'actions',
            header: 'Actions',
            render: (r) => (
                <div style={{display: 'flex', gap: 4}}>
                    <Button size="sm" variant="primary" onClick={() => navigate(`/student/tasks/${r.id}`)}>View</Button>
                    {r.status === 'cancelled' && (
                        <Button size="sm" variant="danger" onClick={() => removeTask(r.id)}>Remove</Button>
                    )}
                </div>
            ),
        },
    ];

    return (
        <>
            <PageHeader title="My Tasks"/>
            <Alert>{list.error}</Alert>
            <Alert type="danger">{error}</Alert>
            <Card>
                <div className="filter-bar">
                    <Select
                        name="status"
                        value={list.filters.status}
                        options={TASK_STATUS_FILTER}
                        onChange={(e) => applyStatusFilter(e.target.value)}
                    />
                </div>
                {list.loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table columns={columns} rows={list.items} emptyText="No tasks assigned"/>
                )}
                <Pagination pagination={list.pagination} onPageChange={list.changePage}/>
            </Card>
        </>
    );
}