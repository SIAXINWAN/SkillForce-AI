import {useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useQuery, useQueryClient} from '@tanstack/react-query';
import {preloadStudentRoute} from '../../utils/preloadStudentRoute';
import {studentTaskDetailQuery, studentTasksQuery, studentWorkCompaniesQuery} from '../../queries/navigationQueries';
import {parseApiError} from '../../utils/apiError';
import {collectSuggestions} from '../../utils/suggestions';
import {
    Alert, Badge, Card, PageHeader, Pagination, Table, TableFilterBar,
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
    const [companyFilter, setCompanyFilter] = useState('');
    const [knownRows, setKnownRows] = useState([]);
    const {data: companies = []} = useQuery(studentWorkCompaniesQuery());
    const {data, isLoading: loading, error: queryError} = useQuery(
        studentTasksQuery(page, searchText, statusFilter, companyFilter)
    );
    const rows = data?.items || [];
    const pagination = data?.pagination || null;
    const error = queryError ? parseApiError(queryError).message : '';

    useEffect(() => {
        if (rows.length > 0) {
            setKnownRows((previous) => {
                const byId = new Map(previous.map((row) => [row.id, row]));
                rows.forEach((row) => byId.set(row.id, row));
                return Array.from(byId.values());
            });
        }
    }, [rows]);

    const taskSuggestions = useMemo(
        () => collectSuggestions(knownRows, [(row) => row.title, (row) => row.order?.title, (row) => row.order?.client_name]),
        [knownRows]
    );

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
        {key: 'company', header: 'Company', sortType: 'string', sortValue: (r) => r.company?.name, render: (r) => r.company?.name ?? '-'},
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
                <TableFilterBar
                    searchValue={searchText}
                    searchPlaceholder="Search tasks or client orders"
                    searchSuggestions={taskSuggestions}
                    onSearchChange={(value) => { setPage(1); setSearchText(value); }}
                    onSelectSuggestion={(value) => { setPage(1); setSearchText(value); }}
                    filters={[
                        { name: 'status', value: statusFilter, options: TASK_STATUS_FILTER, placeholder: 'Task status', onChange: (value) => { setPage(1); setStatusFilter(value); } },
                        ...(companies.length > 1 ? [{ name: 'company_id', value: companyFilter, options: [{value: '', label: 'All companies'}, ...companies.map((company) => ({value: String(company.id), label: company.name}))], placeholder: 'Company', title: companies.find((company) => String(company.id) === companyFilter)?.name || 'All companies', className: 'table-filter-select-company', onChange: (value) => { setPage(1); setCompanyFilter(value); } }] : []),
                    ]}
                />
                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table columns={columns} rows={rows}
                           emptyText="No tasks assigned"
                           onRowMouseEnter={prefetchTask}
                           onRowClick={(r) => navigate(`/student/tasks/${r.id}`)}/>
                )}
                <div className="table-helper-note">Cancelled tasks are hidden by default. Choose “Cancelled” in the status filter to show them.</div>
                <Pagination pagination={pagination} onPageChange={changePage} label="tasks"/>
            </Card>
        </>
    );
}
