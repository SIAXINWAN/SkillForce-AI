import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import {
    Alert, Badge, Button, Card, PageHeader, Pagination,
} from '../../components/ui';

const TABS = [
    { value: 'badge', label: 'Badges' },
    { value: 'certificate', label: 'Certificates' },
];

export default function AchievementListPage() {
    const navigate = useNavigate();
    const location = useLocation();
    const [page, setPage] = useState(1);
    const requestedType = new URLSearchParams(location.search).get('type');
    const [tab, setTab] = useState(requestedType === 'certificate' || location.state?.achievementType === 'certificate' ? 'certificate' : 'badge');

    useEffect(() => {
        const typeFromUrl = new URLSearchParams(location.search).get('type');
        if (typeFromUrl === 'certificate' || typeFromUrl === 'badge') {
            setTab(typeFromUrl);
            setPage(1);
        }
    }, [location.search]);

    const { data, isLoading: loading, error: queryError } = useQuery({
        queryKey: ['company-badges', page, tab],
        queryFn: async () => {
            const res = await client.get('/company/badges', {
                params: { page, type: tab },
            });
            return res.data.data;
        },
        staleTime: 30_000,
    });

    const achievements = data?.items || [];
    const pagination = data?.pagination || null;
    const error = queryError ? parseApiError(queryError).message : '';

    const imageUrl = (filePath) => {
        if (!filePath) return null;
        const base = import.meta.env.VITE_API_URL || '';
        const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
        const apiBase = cleanBase.replace(/\/api$/, '');
        const cleanPath = filePath.replace(/^\//, '');
        return `${apiBase}/storage/${cleanPath}`;
    };

    const changeTab = (nextTab) => {
        if (nextTab === tab) return;
        setTab(nextTab);
        setPage(1);
    };

    const changePage = (p) => {
        setPage(p);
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
                                    onClick={() => changeTab(t.value)}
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
                                onClick={() => navigate(`/company/${a.type === 'certificate' ? 'certificates' : 'badges'}/${a.id}`)}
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
                                        {a.file_type === 'pdf' ? 'PDF' : 'No image'}
                                    </div>
                                ) : null}
                                <div style={{ fontWeight: 600, fontSize: 15, color: '#111' }}>{a.title}</div>
                                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                                    <Badge status={a.type} />
                                    <span style={{ fontSize: 12, color: '#666' }}>{a.file_type?.toUpperCase()}</span>
                                </div>
                                <div style={{ fontSize: 13, color: '#666', marginTop: 4 }}>
                                    {a.student?.name ?? 'Worker'} · {formatDate(a.issued_at)}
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
