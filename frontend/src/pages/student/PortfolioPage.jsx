import {useNavigate} from 'react-router-dom';
import usePagedList from '../../hooks/usePagedList';
import {formatDate} from '../../utils/format';
import {
    Alert, Card, PageHeader, Pagination, Table,
} from '../../components/ui';
import StarRating from "../../components/ui/StarRating.jsx";

export default function PortfolioPage() {
    const navigate = useNavigate();
    const { items, pagination, loading, error, changePage } = usePagedList('/student/portfolio');

    const columns = [
        {key: 'title', header: 'Title'},
        {key: 'description', header: 'Description'},
        {key: 'rating', header: 'Rating', render: (r) => (<StarRating rating={r.rating} size={16} />)},
        {key: 'feedback', header: 'Feedback'},
        {key: 'completed_at', header: 'Completed At', render: (r) => formatDate(r.completed_at)},
        {key: 'company', header: 'Company', render: (r) => r.company?.name ?? '-'},
    ];

    return (
        <>
            <PageHeader title="Digital Portfolio"/>
            <Alert>{error}</Alert>

            <Card>
                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : (
                    <Table columns={columns} rows={items} emptyText="No portfolio entries yet."
                           onRowClick={(r) => navigate(`/student/portfolio/${r.id}`)}/>
                )}
                <Pagination pagination={pagination} onPageChange={changePage}/>
            </Card>
        </>
    );
}