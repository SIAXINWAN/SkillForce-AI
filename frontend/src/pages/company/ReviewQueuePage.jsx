import {useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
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
    const [page, setPage] = useState(1);
    const [notice] = useState('');
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [knownRows, setKnownRows] = useState([]);

    const {data, isLoading: loading, error: queryError} = useQuery({
        queryKey: ['/company/reviews', {page, search: searchText, status: statusFilter}],
        queryFn: async () => (await client.get('/company/reviews', {
            params: {page, search: searchText, status: statusFilter},
        })).data.data,
        staleTime: 3 * 60 * 1000,
        placeholderData: (previous) => previous,
    });
    const rows = data?.items || [];
    const pagination = data?.pagination || null;
    const error = queryError ? parseApiError(queryError).message : '';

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

    const applyFilters = () => {
        setPage(1);
    };

    const changePage = (p) => {
        setPage(p);
    };

    const columns = [
        {key: 'id', header: 'ID', sortType: 'number'},
        {key: 'title', header: 'Task Name', sortType: 'string'},
        {key: 'client', header: 'Client', sortType: 'string', sortValue: (r) => r.order?.client_name, render: (r) => r.order?.client_name ?? '-'},
        {key: 'status', header: 'Status', sortType: 'string', render: (r) => <Badge status={r.status}/>},
        {key: 'progress_percent', header: 'Progress', sortType: 'number', render: (r) => `${r.progress_percent}%`},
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
                <Pagination pagination={pagination} onPageChange={changePage} label="tasks"/>
            </Card>
        </>
    );
}
