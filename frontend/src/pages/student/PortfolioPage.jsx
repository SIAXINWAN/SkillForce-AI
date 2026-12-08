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
    const canSharePortfolio = Boolean(portfolioLink) && hasAchievements;

    return (
        <>
            <PageHeader
                title="Digital Portfolio"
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
                        <Button
                            variant="primary"
                            onClick={() => setShareOpen(true)}
                            disabled={!canSharePortfolio}
                            title={!hasAchievements ? 'Add a badge or certificate before sharing your portfolio.' : undefined}
                            style={{
                                marginLeft: 8,
                                ...(!canSharePortfolio ? {
                                    backgroundColor: '#e5e7eb',
                                    borderColor: '#d1d5db',
                                    color: '#6b7280',
                                } : {}),
                            }}
                        >
                            Share Portfolio
                        </Button>
                    </div>
                }
            />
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
                                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                    </svg>
                                    Copy Link
                                </span>
                            </Button>
                        </div>
                        <Alert type="success">{notice}</Alert>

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
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                                </svg>
                                Share on LinkedIn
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
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                    <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m5.75 14.12c-.24.68-1.41 1.3-1.95 1.38-.51.07-1.15.1-1.85-.12-.42-.13-.97-.31-1.66-.61-2.92-1.26-4.82-4.2-4.96-4.39-.14-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.78-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.01.9 2.16.07.15.12.32.02.51-.09.19-.14.32-.29.49-.15.17-.3.38-.43.51-.14.15-.29.31-.12.6.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.66-.14.27.1 1.7.8 1.99.95.29.14.48.21.55.33.07.12.07.7-.17 1.38z" />
                                </svg>
                                Share via WhatsApp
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
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    <rect x="2" y="4" width="20" height="16" rx="2" />
                                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                </svg>
                                Share via Email
                            </a>
                        </div>
                    </div>
                </Modal>
            )}
        </>
    );
}
