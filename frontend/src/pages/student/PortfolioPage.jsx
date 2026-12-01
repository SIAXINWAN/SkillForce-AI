import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import { useAuth } from '../../context/AuthContext';
import {
    Alert, Badge, Button, Card, Modal, PageHeader, Pagination,
} from '../../components/ui';

    const TABS = [
        { value: 'badge', label: 'Badges' },
        { value: 'certificate', label: 'Certificates' },
    ];

export default function PortfolioPage() {
    const navigate = useNavigate();
    const { user } = useAuth();
    const [notice, setNotice] = useState('');
    const [shareOpen, setShareOpen] = useState(false);
    const [tab, setTab] = useState('badge');
    const [page, setPage] = useState(1);

    const { data, isLoading: loading, error: queryError } = useQuery({
        queryKey: ['student-badges', page, tab],
        queryFn: async () => {
            const res = await client.get('/student/badges', {
                params: { page, type: tab },
            });
            return res.data.data;
        },
        staleTime: 30_000,
    });

    const badges = data?.items || [];
    const pagination = data?.pagination || null;
    const error = queryError ? parseApiError(queryError).message : '';
    const changePage = (p) => setPage(p);

    const imageUrl = (filePath) => {
        if (!filePath) return null;
        const base = import.meta.env.VITE_API_URL || '';
        const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
        const apiBase = cleanBase.replace(/\/api$/, '');
        const cleanPath = filePath.replace(/^\//, '');
        return `${apiBase}/storage/${cleanPath}`;
    };

    const isActive = (value) => tab === value;

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text).then(() => {
            setNotice('Portfolio link copied to clipboard.');
            setTimeout(() => setNotice(''), 3000);
        });
    };

    const portfolioLink = user ? `${window.location.origin}/portfolio/${user.id}` : '';
    const hasAchievements = badges.length > 0;
    const isWorker = Boolean(user?.is_worker);

    return (
        <>
            <PageHeader
                title="Digital Portfolio"
                breadcrumbs={isWorker ? [{ label: 'My Tasks', to: '/student/tasks' }, { label: 'Digital Portfolio' }] : undefined}
                action={
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                        <div style={{ display: 'flex', gap: 4, border: '1px solid #ddd', borderRadius: 6, overflow: 'hidden' }}>
                            {TABS.map((t) => (
                                <Button
                                    key={t.value}
                                    onClick={() => {
                                        if (t.value === tab) return;
                                        setTab(t.value);
                                        setPage(1);
                                    }}
                                    variant={isActive(t.value) ? 'primary' : 'secondary'}
                                    size="sm"
                                >
                                    {t.label}
                                </Button>
                            ))}
                        </div>
                        {hasAchievements ? (
                            <Button variant="primary" onClick={() => setShareOpen(true)} disabled={!portfolioLink} style={{ marginLeft: 8 }}>
                                Share Portfolio
                            </Button>
                        ) : null}
                    </div>
                }
            />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>
            <Card>
                {loading ? (
                    <div role="status" aria-label="Loading portfolio" style={{ minHeight: 180, display: 'grid', placeItems: 'center', color: '#64748b' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                            <span className="inline-loading-spinner" aria-hidden="true" />
                            Loading portfolio...
                        </span>
                    </div>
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
                                    {b.company?.name ?? 'Issuer'} · {formatDate(b.issued_at)}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
                <Pagination pagination={pagination} onPageChange={changePage} />
            </Card>

            {shareOpen && (
                <Modal
                    title="Share Your Verified Digital Portfolio"
                    confirmText="Done"
                    onClose={() => setShareOpen(false)}
                    onConfirm={() => setShareOpen(false)}
                >
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                        <p style={{ margin: 0, fontSize: '13.5px', color: '#475569', lineHeight: 1.55 }}>
                            Showcase your verified TVET badges and workplace credentials to employers on LinkedIn or copy your public verification link.
                        </p>

                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', background: '#f8fafc', padding: '10px 12px', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                            <input
                                type="text"
                                readOnly
                                value={portfolioLink}
                                style={{ flex: 1, border: 'none', background: 'transparent', fontSize: '13px', color: '#0f172a', outline: 'none' }}
                            />
                            <Button size="sm" variant="primary" onClick={() => copyToClipboard(portfolioLink)}>
                                Copy Link
                            </Button>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                            <a
                                href={`https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(portfolioLink)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                    padding: '10px 14px',
                                    borderRadius: 8,
                                    background: '#0a66c2',
                                    color: '#ffffff',
                                    fontWeight: 600,
                                    fontSize: '13.5px',
                                    textDecoration: 'none',
                                }}
                            >
                                in Share on LinkedIn
                            </a>
                            <a
                                href={`https://wa.me/?text=${encodeURIComponent(`Check out my verified Talentry TVET Digital Portfolio: ${portfolioLink}`)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                    padding: '10px 14px',
                                    borderRadius: 8,
                                    background: '#16a34a',
                                    color: '#ffffff',
                                    fontWeight: 600,
                                    fontSize: '13.5px',
                                    textDecoration: 'none',
                                }}
                            >
                                💬 Share via WhatsApp
                            </a>
                            <a
                                href={`mailto:?subject=${encodeURIComponent('My Verified Talentry TVET Portfolio')}&body=${encodeURIComponent(`View my verified skills and credentials here: ${portfolioLink}`)}`}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    gap: 8,
                                    padding: '10px 14px',
                                    borderRadius: 8,
                                    background: '#f1f5f9',
                                    color: '#0f172a',
                                    border: '1px solid #cbd5e1',
                                    fontWeight: 600,
                                    fontSize: '13.5px',
                                    textDecoration: 'none',
                                }}
                            >
                                ✉️ Share via Email
                            </a>
                        </div>
                    </div>
                </Modal>
            )}
        </>
    );
}
