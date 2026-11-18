import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, PageHeader, Pagination,
} from '../../components/ui';

export default function PortfolioPage() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [badges, setBadges] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const imageUrl = (filePath) => {
        if (!filePath) return null;
        const base = import.meta.env.VITE_API_URL || '';
        const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
        const apiBase = cleanBase.replace(/\/api$/, '');
        const cleanPath = filePath.replace(/^\//, '');
        return `${apiBase}/storage/${cleanPath}`;
    };

    const load = useCallback(async () => {
        try {
            const res = await client.get('/student/badges', {
                params: { page },
            });
            setBadges(res.data.data.items || []);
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
        setPage(p);
        setLoading(true);
    };

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text).then(() => {
            setNotice('Portfolio link copied to clipboard.');
            setTimeout(() => setNotice(''), 3000);
        });
    };

    const portfolioLink = user ? `${window.location.origin}/portfolio/${user.id}` : '';

    return (
        <>
            <PageHeader title="Digital Portfolio" action={
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <Button variant="secondary" onClick={() => navigate('/student/tasks')}>Back to Tasks</Button>
                    <Button variant="secondary" onClick={() => copyToClipboard(portfolioLink)} disabled={!portfolioLink}>
                        Share Portfolio
                    </Button>
                </div>
            } />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>
            <Card>
                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : badges.length === 0 ? (
                    <div className="empty-state">No achievements yet.</div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
                        {badges.map((b) => (
                            <div
                                key={b.id}
                                style={{
                                    border: '1px solid #ddd',
                                    borderRadius: 8,
                                    padding: 12,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 8,
                                }}
                                onClick={() => navigate(`/student/badges/${b.id}`)}
                            >
                                {b.file_path && b.file_type === 'image' && (
                                    <img
                                        src={imageUrl(b.file_path)}
                                        alt={b.title}
                                        style={{
                                            width: '100%',
                                            height: 160,
                                            objectFit: 'cover',
                                            borderRadius: 6,
                                            border: '1px solid #eee',
                                        }}
                                    />
                                )}
                                {!b.file_path || b.file_type !== 'image' ? (
                                    <div style={{
                                        width: '100%',
                                        height: 160,
                                        background: '#f5f5f5',
                                        borderRadius: 6,
                                        border: '1px dashed #ccc',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        color: '#999',
                                        fontSize: 14,
                                    }}>
                                        {b.file_type === 'pdf' ? '📄 PDF' : 'No image'}
                                    </div>
                                ) : null}
                                <div style={{ fontWeight: 600, fontSize: 15, color: '#111' }}>{b.title}</div>
                                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                    <Badge status={b.type} />
                                    <span style={{ fontSize: 12, color: '#666' }}>{b.file_type?.toUpperCase()}</span>
                                </div>
                                <div style={{ fontSize: 13, color: '#666', marginTop: 4 }}>
                                    {b.company?.name ?? 'Issuer'} · {b.issued_at ? b.issued_at.slice(0, 10) : '-'}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                <Pagination pagination={pagination} onPageChange={changePage} />
            </Card>
        </>
    );
}
