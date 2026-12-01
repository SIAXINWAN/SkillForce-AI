import {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {companyWorkersQuery} from '../../queries/navigationQueries';
import {parseApiError} from '../../utils/apiError';
import {Alert, Badge, Card, Input, PageHeader, Select, Table} from '../../components/ui';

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
    const {data, isLoading: loading, error: queryError} = useQuery(
        companyWorkersQuery(searchText, statusFilter, availabilityFilter, page)
    );
    const workers = data?.items || [];
    const error = queryError ? parseApiError(queryError).message : '';

    return (
        <>
            <PageHeader title="Workers"/>
            <Alert>{error}</Alert>

            <Card>
                <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16}}>
                    <Input name="search" placeholder="Search by student name" value={searchText}
                           onChange={(e) => { setPage(1); setSearchText(e.target.value); }}
                           style={{flex: 1, minWidth: 200}}/>
                    <Select name="status" value={statusFilter}
                            options={STATUS_FILTER}
                            onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }}
                            style={{flex: 1, minWidth: 150}}/>
                    <Select name="availability" value={availabilityFilter}
                            options={AVAILABILITY_FILTER}
                            onChange={(e) => { setPage(1); setAvailabilityFilter(e.target.value); }}
                            style={{flex: 1, minWidth: 150}}/>
                </div>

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
