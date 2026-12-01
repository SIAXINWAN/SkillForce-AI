import {useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {companyOrdersQuery} from '../../queries/navigationQueries';
import {parseApiError} from '../../utils/apiError';
import {collectSuggestions} from '../../utils/suggestions';
import {Alert, Badge, Button, Card, PageHeader, Table, TableFilterBar} from '../../components/ui';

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
    const {data, isLoading: loading, isFetching, error: queryError} = useQuery(
        {
            ...companyOrdersQuery(searchText, statusFilter, page),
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
                <TableFilterBar
                    searchValue={searchText}
                    searchPlaceholder="Search client orders or clients"
                    searchSuggestions={orderSuggestions}
                    onSearchChange={(value) => { setPage(1); setSearchText(value); }}
                    filters={[{ name: 'status', value: statusFilter, options: STATUS_FILTER, placeholder: 'Order status', onChange: (value) => { setPage(1); setStatusFilter(value); } }]}
                />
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
