import {useMemo, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import {companyOrdersQuery} from '../../queries/navigationQueries';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import {parseApiError} from '../../utils/apiError';
import {collectSuggestions} from '../../utils/suggestions';
import {Alert, Badge, Button, Card, Input, PageHeader, Select} from '../../components/ui';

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
    const debouncedSearch = useDebouncedValue(searchText, 120);
    const {data, isLoading: loading, isFetching, error: queryError} = useQuery(
        {
            ...companyOrdersQuery(debouncedSearch, statusFilter),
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
                           onChange={(e) => setSearchText(e.target.value)}
                           suggestions={orderSuggestions}
                           style={{flex: 1, minWidth: 200}}/>
                    <Select name="status" value={statusFilter}
                            options={STATUS_FILTER}
                            onChange={(e) => setStatusFilter(e.target.value)}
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
                    <table style={{width: '100%', borderCollapse: 'collapse'}}>
                        <thead>
                        <tr>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Order ID</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Title</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Client</th>
                            <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Status</th>
                        </tr>
                        </thead>
                        <tbody>
                        {orders.map((o) => (
                            <tr key={o.id}
                                style={{cursor: 'pointer'}}
                                onClick={() => navigate(`/company/orders/${o.id}`)}
                            >
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{o.id}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{o.title}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{o.client_name}</td>
                                <td style={{padding: 8, borderBottom: '1px solid #ddd'}}><Badge status={o.status ?? 'unknown'}/></td>
                            </tr>
                        ))}
                        </tbody>
                    </table>
                )}
            </Card>
        </>
    );
}
