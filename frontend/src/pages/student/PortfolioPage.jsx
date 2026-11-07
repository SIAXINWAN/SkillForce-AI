import {useCallback, useEffect, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {formatDate} from '../../utils/format';
import {
    Alert, Button, Card, PageHeader, Pagination, Table,
} from '../../components/ui';
import StarRating from "../../components/ui/StarRating.jsx";

export default function PortfolioPage() {
    const navigate = useNavigate();
    const [items, setItems] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const load = useCallback(async () => {
        try {
            const res = await client.get('/student/portfolio', {params: {page}});
            setItems(res.data.data.items);
            setPagination(res.data.data.pagination);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [page]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    const changePage = (p) => {
        setLoading(true);
        setPage(p);
    };

    const columns = [
        {key: 'title', header: 'Title'},
        {key: 'description', header: 'Description'},
        {key: 'rating', header: 'Rating', render: (r) => (<StarRating rating={r.rating} size={16} />)},
        {key: 'feedback', header: 'Feedback'},
        {key: 'completed_at', header: 'Completed At', render: (r) => formatDate(r.completed_at)},
        {key: 'company', header: 'Company', render: (r) => r.company?.name ?? '-'},
        {
            key: 'actions',
            header: 'Actions',
            render: (r) => (
                <Button size="sm" variant="primary" onClick={() => navigate(`/student/portfolio/${r.id}`)}>View Details</Button>
            ),
        },
    ];

    return (
        <>
            <PageHeader title="Digital Portfolio"/>
            <Alert>{error}</Alert>

            <Card>
                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table columns={columns} rows={items} emptyText="No portfolio entries yet."/>
                )}
                <Pagination pagination={pagination} onPageChange={changePage}/>
            </Card>
        </>
    );
}