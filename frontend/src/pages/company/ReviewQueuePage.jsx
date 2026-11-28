import {useCallback, useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {collectSuggestions} from '../../utils/suggestions';
import {
    Alert, Badge, Button, Card, Input, PageHeader, Pagination, Select, Table,
} from '../../components/ui';

const STATUS_OPTIONS = [
    {value: '', label: 'All statuses'},
    {value: 'assigned', label: 'Assigned'},
    {value: 'in_progress', label: 'In Progress'},
    {value: 'submitted', label: 'Submitted'},
    {value: 'needs_correction', label: 'Needs Correction'},
    {value: 'approved', label: 'Approved'},
    {value: 'cancelled', label: 'Cancelled'},
];

export default function ReviewQueuePage() {
    const navigate = useNavigate();
    const [rows, setRows] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice] = useState('');
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [knownRows, setKnownRows] = useState([]);

    useEffect(() => {
        if (rows.length > 0) {
            setKnownRows((prev) => {
                const map = new Map(prev.map((r) => [r.id, r]));
                rows.forEach((r) => map.set(r.id, r));
                return Array.from(map.values());
            });
        }
    }, [rows]);

    const taskSuggestions = useMemo(
        () => collectSuggestions(knownRows, [(r) => r.title, (r) => r.order?.client_name]),
        [knownRows]
    );

    const load = useCallback(async () => {
        try {
            const res = await client.get('/company/reviews', {
                params: {page, search: searchText, status: statusFilter},
            });
            setRows(res.data.data.items);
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

    const applyFilters = () => {
        setPage(1);
        setLoading(true);
        load();
    };

    const changePage = (p) => {
        setLoading(true);
        setPage(p);
    };

    const columns = [
        {key: 'id', header: 'ID'},
        {key: 'title', header: 'Task Name'},
        {key: 'client', header: 'Client', render: (r) => r.order?.client_name ?? '-'},
        {key: 'status', header: 'Status', render: (r) => <Badge status={r.status}/>},
        {key: 'progress_percent', header: 'Progress', render: (r) => `${r.progress_percent}%`},
    ];

    return (
        <>
            <PageHeader title="Task Reviews"/>
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <Card>
                <form className="filter-bar" onSubmit={(e) => {
                    e.preventDefault();
                    applyFilters();
                }}>
                    <Input name="search" placeholder="Search by task title" value={searchText}
                           suggestions={taskSuggestions}
                           onSelectSuggestion={(val) => setSearchText(val)}
                           onChange={(e) => setSearchText(e.target.value)}/>
                    <Select name="status" value={statusFilter}
                            options={STATUS_OPTIONS}
                            onChange={(e) => setStatusFilter(e.target.value)}/>
                    <Button type="submit">Filter</Button>
                </form>

                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table columns={columns} rows={rows}
                           emptyText="No tasks found."
                           onRowClick={(r) => navigate(`/company/assignments/${r.id}`, { state: { from: 'reviews' } })}/>
                )}
                <Pagination pagination={pagination} onPageChange={changePage}/>
            </Card>
        </>
    );
}