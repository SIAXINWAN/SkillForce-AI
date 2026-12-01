import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {preloadStudentRoute} from '../../routes/studentRoutes';
import {studentTaskDetailQuery, studentTasksQuery} from '../../queries/navigationQueries';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Badge, Card, Input, PageHeader, Pagination, Select, Table,
} from '../../components/ui';

const TASK_STATUS_FILTER = [
    {value: '', label: 'All except cancelled'},
    {value: 'assigned', label: 'Assigned'},
    {value: 'in_progress', label: 'In Progress'},
    {value: 'submitted', label: 'Submitted'},
    {value: 'needs_correction', label: 'Needs Correction'},
    {value: 'approved', label: 'Approved'},
    {value: 'cancelled', label: 'Cancelled'},
];

export default function TaskBoardPage() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [page, setPage] = useState(1);
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const {data, isLoading: loading, error: queryError} = useQuery(
        studentTasksQuery(page, searchText, statusFilter)
    );
    const rows = data?.items || [];
    const pagination = data?.pagination || null;
    const error = queryError ? parseApiError(queryError).message : '';

    const changePage = (p) => {
        setPage(p);
    };
    const prefetchTask = (row) => {
        Promise.all([
            preloadStudentRoute('/student/tasks/:id'),
            queryClient.prefetchQuery(studentTaskDetailQuery(row.id)),
        ]).catch((prefetchError) => {
            console.error(`Task prefetch failed for ${row.id}`, prefetchError);
        });
    };

    const columns = [
        {key: 'id', header: 'Task ID', sortType: 'number'},
        {key: 'title', header: 'Task', sortType: 'string'},
        {key: 'order', header: 'Client Order', sortType: 'string', sortValue: (r) => r.order?.title, render: (r) => r.order?.title ?? '-'},
        {key: 'status', header: 'Status', render: (r) => <Badge status={r.status}/>},
        {key: 'progress_percent', header: 'Progress', sortType: 'number', render: (r) => r.status === 'cancelled' ? '-' : `${r.progress_percent}%`},
    ];

    return (
        <>
            <PageHeader title="My Tasks"/>
            <Alert>{error}</Alert>
            <Card>
                <div className="filter-bar" style={{display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center'}}>
                    <Input name="search" placeholder="Search by task title or client name" value={searchText}
                           onChange={(e) => setSearchText(e.target.value)}
                           style={{flex: 1, minWidth: 200}}/>
                    <Select name="status" value={statusFilter}
                            options={TASK_STATUS_FILTER}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            style={{flex: 1, minWidth: 150}}/>
                    <div style={{fontSize: '0.85em', color: '#6B7280'}}>
                        Cancelled tasks are hidden by default. Use the filter to show them.
                    </div>
                </div>
                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table columns={columns} rows={rows}
                           emptyText="No tasks assigned"
                           onRowMouseEnter={prefetchTask}
                           onRowClick={(r) => navigate(`/student/tasks/${r.id}`)}/>
                )}
                <Pagination pagination={pagination} onPageChange={changePage} label="tasks"/>
            </Card>
        </>
    );
}
