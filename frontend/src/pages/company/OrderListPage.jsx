import {useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {companyOrdersQuery} from '../../queries/navigationQueries';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import {parseApiError} from '../../utils/apiError';
import {collectSuggestions} from '../../utils/suggestions';
import {Alert, Badge, Button, Card, Input, PageHeader, Select, Table} from '../../components/ui';

const STATUS_FILTER = [
    {value: '', label: 'All statuses'},
    {value: 'new', label: 'New'},
    {value: 'in_progress', label: 'In Progress'},
    {value: 'completed', label: 'Completed'},
    {value: 'cancelled', label: 'Cancelled'},
];

export default function OrderListPage() {
    const navigate = useNavigate();
    const [searchText, setSearchText] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [page, setPage] = useState(1);
    const debouncedSearch = useDebouncedValue(searchText, 120);
    const {data, isLoading: loading, isFetching, error: queryError} = useQuery(
        {
            ...companyOrdersQuery(debouncedSearch, statusFilter, page),
            placeholderData: (previous) => previous,
        }
    );
    const orders = useMemo(() => data?.items || [], [data?.items]);
    const error = queryError ? parseApiError(queryError).message : '';
    const orderSuggestions = useMemo(
        () => collectSuggestions(orders, [(o) => o.title, (o) => o.client_name]),
        [orders]
    );

    return (
        <>
            <PageHeader title="Client Orders" action={
                <Button variant="primary" onClick={() => navigate('/company/orders/new')}>
                    Create Order
                </Button>
            }/>
            <Alert>{error}</Alert>

            <Card>
                <div style={{display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16}}>
                    <Input name="search" placeholder="Search by title or client name" value={searchText}
                           onChange={(e) => { setPage(1); setSearchText(e.target.value); }}
                           suggestions={orderSuggestions}
                           style={{flex: 1, minWidth: 200}}/>
                    <Select name="status" value={statusFilter}
                            options={STATUS_FILTER}
                            onChange={(e) => { setPage(1); setStatusFilter(e.target.value); }}
                            style={{flex: 1, minWidth: 150}}/>
                </div>
                {isFetching && !loading && (
                    <div role="status" style={{fontSize: 12, color: '#706f6c', marginBottom: 8}}>
                        Updating results…
                    </div>
                )}

                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table columns={[
                        {key: 'id', header: 'Order ID', sortType: 'number'},
                        {key: 'title', header: 'Title', sortType: 'string'},
                        {key: 'client_name', header: 'Client', sortType: 'string'},
                        {key: 'status', header: 'Status', sortType: 'string', render: (o) => <Badge status={o.status ?? 'unknown'}/>},
                    ]} rows={orders} emptyText="No client orders found" pagination={data?.pagination} onPageChange={setPage} recordLabel="client orders" onRowClick={(o) => navigate(`/company/orders/${o.id}`)}/>
                )}
            </Card>
        </>
    );
}
