import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import {
    Alert, Badge, Button, Card, DetailPageShell, PageHeader,
} from '../../components/ui';

export default function BadgeDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { user } = useAuth();
    const { data: badge, isLoading, isError, error: queryError, refetch } = useQuery({
        queryKey: ['student-badge', id],
        queryFn: async () => (await client.get(`/student/badges/${id}`)).data.data,
    });
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const [previewOpen, setPreviewOpen] = useState(false);
    const [shareOpen, setShareOpen] = useState(false);
    const shareMenuRef = useRef(null);

    useEffect(() => {
        if (!shareOpen) return undefined;

        const handlePointerDown = (event) => {
            if (!shareMenuRef.current?.contains(event.target)) setShareOpen(false);
        };
        const handleKeyDown = (event) => {
            if (event.key === 'Escape') setShareOpen(false);
        };

        document.addEventListener('pointerdown', handlePointerDown);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('pointerdown', handlePointerDown);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [shareOpen]);

    const imageUrl = (filePath) => {
        if (!filePath) return null;
        const base = import.meta.env.VITE_API_URL || '';
        const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
        const apiBase = cleanBase.replace(/\/api$/, '');
        const cleanPath = filePath.replace(/^\//, '');
        return `${apiBase}/storage/${cleanPath}`;
    };

    const copyToClipboard = (text, message = 'Badge link copied to clipboard.') => {
        navigator.clipboard.writeText(text).then(() => {
            setNotice(message);
            setTimeout(() => setNotice(''), 3000);
        });
    };

    const badgeLink = user && badge ? `${window.location.origin}/portfolio/${user.id}/${badge.id}` : '';
    const verificationLink = badge?.verification_hash
        ? `${window.location.origin}/verify/${encodeURIComponent(badge.verification_hash)}`
        : '';

    const downloadBadge = async () => {
        try {
            const res = await client.get(`/student/badges/${id}/download`, {
                responseType: 'blob',
                headers: { Accept: '*/*' },
            });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            const disposition = res.headers['content-disposition'] || '';
            const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
            const ext = badge?.file_path && badge.file_path.includes('.')
                ? '.' + badge.file_path.split('.').pop()
                : '';
            const fallbackName = `badge_${id}.${ext}`;
            link.setAttribute('download', filenameMatch ? filenameMatch[1].replace(/['"]/g, '') : fallbackName);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    if (isLoading || isError || !badge) return <DetailPageShell isLoading={isLoading} isError={isError || (!isLoading && !badge)} error={isError ? parseApiError(queryError).message : 'Badge not found.'} onRetry={refetch} />;

    return (
        <>
            <PageHeader
                title={badge.title}
                breadcrumbs={[
                    { label: 'Digital Portfolio', to: '/student/portfolio' },
                    { label: badge.title },
                ]}
                action={
                    <div ref={shareMenuRef} style={{ position: 'relative' }}>
                        <Button
                            variant="primary"
                            onClick={() => setShareOpen((open) => !open)}
                            disabled={!badgeLink}
                            aria-expanded={shareOpen}
                            aria-controls="badge-share-dropdown"
                        >
                            Share Badge
                        </Button>
                        {shareOpen && (
                            <div
                                id="badge-share-dropdown"
                                className="badge-share-dropdown"
                                role="group"
                                aria-label="Badge sharing options"
                            >
                                <a
                                    className="badge-share-dropdown-option linkedin"
                                    href={`https://www.linkedin.com/profile/add?startTask=CERTIFICATION_NAME&name=${encodeURIComponent(badge.title || 'TVET Skill Credential')}&organizationName=${encodeURIComponent(badge.company?.name || 'Talentry')}&certUrl=${encodeURIComponent(badgeLink)}&certId=${encodeURIComponent(badge.verification_hash || String(badge.id))}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setShareOpen(false)}
                                    style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                        <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
                                    </svg>
                                    <span>Add to LinkedIn</span>
                                </a>
                                <a
                                    className="badge-share-dropdown-option whatsapp"
                                    href={`https://wa.me/?text=${encodeURIComponent(`Check out my verified Talentry badge: ${badge.title || 'TVET Skill Credential'} ${badgeLink}`)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setShareOpen(false)}
                                    style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                                        <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m5.75 14.12c-.24.68-1.41 1.3-1.95 1.38-.51.07-1.15.1-1.85-.12-.42-.13-.97-.31-1.66-.61-2.92-1.26-4.82-4.2-4.96-4.39-.14-.19-1.18-1.57-1.18-3 0-1.42.75-2.12 1.01-2.41.27-.29.58-.36.78-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.01.9 2.16.07.15.12.32.02.51-.09.19-.14.32-.29.49-.15.17-.3.38-.43.51-.14.15-.29.31-.12.6.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.73-.85.92-1.14.19-.29.39-.24.66-.14.27.1 1.7.8 1.99.95.29.14.48.21.55.33.07.12.07.7-.17 1.38z" />
                                    </svg>
                                    <span>Share on WhatsApp</span>
                                </a>
                                <a
                                    className="badge-share-dropdown-option"
                                    href={`mailto:?subject=${encodeURIComponent(`My verified badge: ${badge.title || 'TVET Skill Credential'}`)}&body=${encodeURIComponent(`View my verified Talentry badge: ${badgeLink}`)}`}
                                    onClick={() => setShareOpen(false)}
                                    style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <rect x="2" y="4" width="20" height="16" rx="2" />
                                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                                    </svg>
                                    <span>Share via Email</span>
                                </a>
                                <button
                                    type="button"
                                    className="badge-share-dropdown-option"
                                    onClick={() => {
                                        copyToClipboard(badgeLink, 'Badge page link copied to clipboard.');
                                        setShareOpen(false);
                                    }}
                                    disabled={!badgeLink}
                                    style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                        <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                    </svg>
                                    <span>Copy Badge Page Link</span>
                                </button>
                                <button
                                    type="button"
                                    className="badge-share-dropdown-option"
                                    onClick={() => {
                                        copyToClipboard(verificationLink, 'Verification link copied to clipboard.');
                                        setShareOpen(false);
                                    }}
                                    disabled={!verificationLink}
                                    style={{ display: 'flex', alignItems: 'center', gap: 10 }}
                                >
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                        <path d="M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                                        <path d="M14 11a5 5 0 0 0-7.07 0l-3 3A5 5 0 0 0 11 21.07l1.71-1.71" />
                                    </svg>
                                    <span>Copy Verification Link</span>
                                </button>
                            </div>
                        )}
                    </div>
                }
            />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <div
                style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                    gap: 24,
                    alignItems: 'start',
                }}
            >
                {/* Left 40% Media Showcase */}
                <div
                    style={{
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        borderRadius: 12,
                        padding: 24,
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 16,
                    }}
                >
                    {badge.file_path && badge.file_type === 'image' ? (
                        <div
                            onClick={() => setPreviewOpen(true)}
                            title="Click to enlarge"
                            style={{
                                width: '100%',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                cursor: 'zoom-in',
                            }}
                        >
                            <img
                                src={badge.file_url || imageUrl(badge.file_path)}
                                alt={badge.title || 'Achievement preview'}
                                style={{
                                    maxWidth: '100%',
                                    maxHeight: 360,
                                    objectFit: 'contain',
                                    borderRadius: 8,
                                    boxShadow: '0 4px 12px rgba(15, 23, 42, 0.08)',
                                }}
                            />
                        </div>
                    ) : badge.file_path && badge.file_type === 'pdf' ? (
                        <div style={{ padding: '32px 16px', textAlign: 'center', color: '#475569' }}>
                            <div style={{ fontSize: 36, marginBottom: 8 }}>📄</div>
                            <div style={{ fontSize: 14, fontWeight: 600, color: '#0f172a' }}>Certificate PDF</div>
                            <div style={{ fontSize: 13, color: '#64748b', marginTop: 4 }}>Download the file below to view the full document.</div>
                        </div>
                    ) : (
                        <div style={{ padding: '32px 16px', textAlign: 'center', color: '#94a3b8', fontSize: 13 }}>
                            No preview available
                        </div>
                    )}

                    {badge.file_path && (
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
                            {badge.file_type === 'image' && (
                                <Button variant="secondary" size="sm" onClick={() => setPreviewOpen(true)}>
                                    Enlarge Preview
                                </Button>
                            )}
                            <Button variant="secondary" size="sm" onClick={downloadBadge}>
                                Download File
                            </Button>
                        </div>
                    )}
                </div>

                {/* Right 60% Credential Details */}
                <Card>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                        <div>
                            <div style={{ marginBottom: 10 }}>
                                <Badge status={badge.type} />
                            </div>
                            <h2 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 700, color: '#0f172a', lineHeight: 1.3 }}>
                                {badge.title}
                            </h2>
                            <div style={{ marginTop: 8, fontSize: '13.5px', color: '#475569', display: 'flex', flexWrap: 'wrap', gap: '6px 14px' }}>
                                <span>
                                    Issued by <strong style={{ color: '#0f172a' }}>{badge.company?.name ?? '-'}</strong>
                                </span>
                                <span style={{ color: '#cbd5e1' }}>·</span>
                                <span>
                                    Issued on <strong style={{ color: '#0f172a' }}>{formatDate(badge.issued_at)}</strong>
                                </span>
                            </div>
                        </div>

                        {badge.description && (
                            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 14 }}>
                                <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6 }}>
                                    Description
                                </div>
                                <div style={{ fontSize: 14, color: '#334155', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                                    {badge.description}
                                </div>
                            </div>
                        )}

                        {badge.feedback && (
                            <div style={{ background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 14px' }}>
                                <div style={{ fontSize: 12, fontWeight: 600, color: '#64748b', marginBottom: 4 }}>Issuer Feedback</div>
                                <div style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.5 }}>{badge.feedback}</div>
                            </div>
                        )}

                        {badge.assignment && (
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', paddingTop: 12, borderTop: '1px solid #f1f5f9' }}>
                                <div style={{ fontSize: 13, color: '#475569' }}>
                                    Related Task: <strong style={{ color: '#0f172a' }}>{badge.assignment.title}</strong>
                                </div>
                                <Button variant="secondary" size="sm" onClick={() => navigate(`/student/tasks/${badge.assignment.id}`)}>
                                    View Task Detail
                                </Button>
                            </div>
                        )}

                        {/* Verification Block */}
                        <div
                            style={{
                                marginTop: 4,
                                background: '#f0fdf4',
                                border: '1px solid #bbf7d0',
                                borderRadius: 8,
                                padding: '12px 14px',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: 6,
                            }}
                        >
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12.5, fontWeight: 700, color: '#15803d' }}>
                                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                                    <polyline points="9 12 11 14 15 10" />
                                </svg>
                                Online Verification Link
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                                <code
                                    style={{
                                        fontSize: 12,
                                        color: '#166534',
                                        background: 'rgba(255,255,255,0.75)',
                                        padding: '4px 8px',
                                        borderRadius: 4,
                                        border: '1px solid #dcfce7',
                                        wordBreak: 'break-all',
                                        flex: 1,
                                    }}
                                >
                                    {badge.verification_hash || '-'}
                                </code>
                                {badge.verification_hash && (
                                    <>
                                        <Button
                                            variant="secondary"
                                            size="sm"
                                            onClick={() => navigate(`/verify/${encodeURIComponent(badge.verification_hash)}`)}
                                        >
                                            Verify Now
                                        </Button>
                                        <button
                                            type="button"
                                            title="Copy Verification Code"
                                            onClick={() => copyToClipboard(badge.verification_hash, 'Verification code copied to clipboard.')}
                                            style={{
                                                display: 'inline-flex',
                                                alignItems: 'center',
                                                gap: 4,
                                                padding: '4px 10px',
                                                borderRadius: 6,
                                                border: '1px solid #86efac',
                                                background: '#ffffff',
                                                color: '#15803d',
                                                fontSize: 12,
                                                fontWeight: 600,
                                                cursor: 'pointer',
                                            }}
                                        >
                                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                                                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
                                            </svg>
                                            Copy Code
                                        </button>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                </Card>
            </div>

            {previewOpen && badge.file_path && badge.file_type === 'image' && (
                <div
                    onClick={() => setPreviewOpen(false)}
                    style={{
                        position: 'fixed',
                        inset: 0,
                        background: 'rgba(15, 23, 42, 0.78)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: 24,
                        zIndex: 1000,
                        cursor: 'zoom-out',
                    }}
                >
                    <img
                        src={badge.file_url || imageUrl(badge.file_path)}
                        alt={badge.title || 'Achievement enlarged preview'}
                        style={{
                            maxWidth: '92vw',
                            maxHeight: '88vh',
                            objectFit: 'contain',
                            borderRadius: 10,
                            boxShadow: '0 20px 40px rgba(0,0,0,0.35)',
                            background: '#ffffff',
                        }}
                    />
                </div>
            )}
        </>
    );
}
