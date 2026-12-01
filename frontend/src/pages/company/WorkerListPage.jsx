import {useEffect, useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {companyWorkersQuery} from '../../queries/navigationQueries';
import {parseApiError} from '../../utils/apiError';
import {collectSuggestions} from '../../utils/suggestions';
import {Alert, Badge, Card, PageHeader, Table, TableFilterBar} from '../../components/ui';

const STATUS_FILTER = [
    {value: '', label: 'All statuses'},
    {value: 'active', label: 'Active'},
    {value: 'inactive', label: 'Inactive'},
];

const AVAILABILITY_FILTER = [
    {value: '', label: 'All availability'},
    {value: 'available', label: 'Available'},
    {value: 'busy', label: 'Busy'},
    {value: 'unavailable', label: 'Unavailable'},
];

export default function WorkerListPage() {
    const navigate = useNavigate();
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [availabilityFilter, setAvailabilityFilter] = useState('');
    const [page, setPage] = useState(1);
    const [knownWorkers, setKnownWorkers] = useState([]);
    const {data, isLoading: loading, error: queryError} = useQuery(
        companyWorkersQuery(searchText, statusFilter, availabilityFilter, page)
    );
    const workers = data?.items || [];
    const error = queryError ? parseApiError(queryError).message : '';

    useEffect(() => {
        if (workers.length > 0) {
            setKnownWorkers((previous) => {
                const byId = new Map(previous.map((worker) => [worker.id, worker]));
                workers.forEach((worker) => byId.set(worker.id, worker));
                return Array.from(byId.values());
            });
        }
    }, [workers]);

    const workerSuggestions = useMemo(
        () => collectSuggestions(knownWorkers, [(worker) => worker.student?.name]),
        [knownWorkers]
    );

    return (
        <>
            <PageHeader title="Workers"/>
            <Alert>{error}</Alert>

            <Card>
                <TableFilterBar
                    searchValue={searchText}
                    searchPlaceholder="Search workers by student name"
                    searchSuggestions={workerSuggestions}
                    onSearchChange={(value) => { setPage(1); setSearchText(value); }}
                    onSelectSuggestion={(value) => { setPage(1); setSearchText(value); }}
                    filters={[
                        { name: 'status', value: statusFilter, options: STATUS_FILTER, placeholder: 'Worker status', onChange: (value) => { setPage(1); setStatusFilter(value); } },
                        { name: 'availability', value: availabilityFilter, options: AVAILABILITY_FILTER, placeholder: 'Availability', onChange: (value) => { setPage(1); setAvailabilityFilter(value); } },
                    ]}
                />

                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table columns={[
                        {key: 'id', header: 'ID', sortType: 'number'},
                        {key: 'student_name', header: 'Student Name', sortType: 'string', sortValue: (w) => w.student?.name, render: (w) => w.student?.name ?? '-'},
                        {key: 'status', header: 'Status', sortType: 'string', render: (w) => <Badge status={w.status ?? 'unknown'}/>},
                        {key: 'availability', header: 'Availability', sortType: 'string', render: (w) => <Badge status={w.availability ?? 'unknown'}/>},
                    ]} rows={workers} emptyText="No workers found" pagination={data?.pagination} onPageChange={setPage} recordLabel="workers" onRowClick={(w) => navigate(`/company/workers/${w.id}`)}/>
                )}
            </Card>
        </>
    );
}
