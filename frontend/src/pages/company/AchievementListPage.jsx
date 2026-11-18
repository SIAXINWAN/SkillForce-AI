import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, PageHeader, Pagination,
} from '../../components/ui';

    const TABS = [
        { value: 'badge', label: 'Badges' },
        { value: 'certificate', label: 'Certificates' },
    ];

export default function AchievementListPage() {
    const navigate = useNavigate();
    const [achievements, setAchievements] = useState([]);
    const [pagination, setPagination] = useState(null);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [tab, setTab] = useState('badge');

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
            const res = await client.get('/company/badges', {
                params: { page, type: tab },
            });
            setAchievements(res.data.data.items || []);
            setPagination(res.data.data.pagination);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [page, tab]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    const changePage = (p) => {
        setPage(p);
        setLoading(true);
    };

    const isActive = (value) => tab === value;

    return (
        <>
            <PageHeader
                title="Achievement"
                action={
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: 4, border: '1px solid #ddd', borderRadius: 6, overflow: 'hidden' }}>
                            {TABS.map((t) => (
                                <Button
                                    key={t.value}
                                    onClick={() => setTab(t.value)}
                                    variant={isActive(t.value) ? 'primary' : 'secondary'}
                                    size="sm"
                                >
                                    {t.label}
                                </Button>
                            ))}
                        </div>
                        <Button
                            variant="primary"
                            onClick={() => navigate('/company/badges/new')}
                            style={{ marginLeft: 8 }}
                        >
                            Issue Achievement
                        </Button>
                    </div>
                }
            />
            <Alert>{error}</Alert>
            <Card>
                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : achievements.length === 0 ? (
                    <div className="empty-state">No achievements yet.</div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 16 }}>
                        {achievements.map((a) => (
                            <div
                                key={a.id}
                                style={{
                                    border: '1px solid #ddd',
                                    borderRadius: 8,
                                    padding: 12,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 8,
                                }}
                                onClick={() => navigate(`/company/badges/${a.id}`)}
                            >
                                {a.file_path && a.file_type === 'image' && (
                                    <img
                                        src={imageUrl(a.file_path)}
                                        alt={a.title}
                                        style={{
                                            width: '100%',
                                            height: 160,
                                            objectFit: 'cover',
                                            borderRadius: 6,
                                            border: '1px solid #eee',
                                        }}
                                    />
                                )}
                                {!a.file_path || a.file_type !== 'image' ? (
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
                                        {a.file_type === 'pdf' ? '📄 PDF' : 'No image'}
                                    </div>
                                ) : null}
                                <div style={{ fontWeight: 600, fontSize: 15, color: '#111' }}>{a.title}</div>
                                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                    <Badge status={a.type} />
                                    <span style={{ fontSize: 12, color: '#666' }}>{a.file_type?.toUpperCase()}</span>
                                </div>
                                <div style={{ fontSize: 13, color: '#666', marginTop: 4 }}>
                                    {a.student?.name ?? 'Worker'} · {a.issued_at ? a.issued_at.slice(0, 10) : '-'}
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
