import {useCallback, useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import client from '../../api/client';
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
    const [rows, setRows] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState('');

    const load = useCallback(async () => {
        try {
            const res = await client.get('/student/tasks', {
                params: {page, search: searchText, status: statusFilter},
            });
            setRows(res.data.data.items || []);
            setPagination(res.data.data.pagination);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [page, searchText, statusFilter]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    const changePage = (p) => {
        setPage(p);
        setLoading(true);
    };

    const columns = [
        {key: 'id', header: 'Task ID'},
        {key: 'title', header: 'Task'},
        {key: 'order', header: 'Client Order', render: (r) => r.order?.client_name ?? '-'},
        {key: 'status', header: 'Status', render: (r) => <Badge status={r.status}/>},
        {key: 'progress_percent', header: 'Progress', render: (r) => r.status === 'cancelled' ? '-' : `${r.progress_percent}%`},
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
                           onRowClick={(r) => navigate(`/student/tasks/${r.id}`)}/>
                )}
                <Pagination pagination={pagination} onPageChange={changePage}/>
            </Card>
        </>
    );
}
