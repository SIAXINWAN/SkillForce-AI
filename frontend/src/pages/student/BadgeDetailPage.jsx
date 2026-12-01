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

    const copyToClipboard = (text) => {
        navigator.clipboard.writeText(text).then(() => {
            setNotice('Badge link copied to clipboard.');
            setTimeout(() => setNotice(''), 3000);
        });
    };

    const badgeLink = user && badge ? `${window.location.origin}/portfolio/${user.id}/${badge.id}` : '';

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
                                >
                                    Add to LinkedIn
                                </a>
                                <a
                                    className="badge-share-dropdown-option whatsapp"
                                    href={`https://wa.me/?text=${encodeURIComponent(`Check out my verified Talentry badge: ${badge.title || 'TVET Skill Credential'} ${badgeLink}`)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    onClick={() => setShareOpen(false)}
                                >
                                    Share on WhatsApp
                                </a>
                                <a
                                    className="badge-share-dropdown-option"
                                    href={`mailto:?subject=${encodeURIComponent(`My verified badge: ${badge.title || 'TVET Skill Credential'}`)}&body=${encodeURIComponent(`View my verified Talentry badge: ${badgeLink}`)}`}
                                    onClick={() => setShareOpen(false)}
                                >
                                    Share via Email
                                </a>
                                <button
                                    type="button"
                                    className="badge-share-dropdown-option"
                                    onClick={() => {
                                        copyToClipboard(badgeLink);
                                        setShareOpen(false);
                                    }}
                                >
                                    Copy Verification Link
                                </button>
                            </div>
                        )}
                    </div>
                }
            />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            {badge.assignment ? (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, alignItems: 'start' }}>
                    <Card title="Achievement Detail">
                        <p><strong>Badge ID:</strong> {badge.id}</p>
                        <p><strong>Title:</strong> {badge.title}</p>
                        <p><strong>Type:</strong> <Badge status={badge.type} /></p>
                        <p><strong>File Type:</strong> {badge.file_type}</p>
                        <p><strong>Description:</strong> {badge.description}</p>
                        {badge.feedback && <p><strong>Feedback:</strong> {badge.feedback}</p>}
                        <p><strong>Issuer:</strong> {badge.company?.name ?? '-'}</p>
                        <p><strong>Issued At:</strong> {formatDate(badge.issued_at)}</p>
                        <p><strong>Verification Hash:</strong> {badge.verification_hash}</p>

                        {badge.file_path && (
                            <div style={{ marginTop: 16 }}>
                                {badge.file_type === 'image' && (
                                    <img
                                        src={badge.file_url || imageUrl(badge.file_path)}
                                        alt="Badge preview"
                                        style={{ width: '100%', maxWidth: 500, height: 'auto', border: '1px solid #ddd', borderRadius: 8, display: 'block', margin: '0 auto' }}
                                    />
                                )}
                                {badge.file_type === 'pdf' && (
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9em', color: '#666', marginBottom: 8 }}>
                                        📄 PDF file — click download below to view.
                                    </div>
                                )}
                                <Button variant="secondary" size="sm" onClick={downloadBadge} style={{ marginTop: 8 }}>
                                    Download Badge File
                                </Button>
                            </div>
                        )}
                    </Card>

                    <Card title="Related Task">
                        <p><strong>Task:</strong> {badge.assignment.title}</p>
                        <p><strong>Task ID:</strong> {badge.assignment.id}</p>
                        <Button variant="secondary" size="sm" onClick={() => navigate(`/student/tasks/${badge.assignment.id}`)}>
                            View Task Detail
                        </Button>
                    </Card>
                </div>
            ) : (
                <Card title="Achievement Detail" style={{ maxWidth: 800, margin: '0 auto' }}>
                    <p><strong>Badge ID:</strong> {badge.id}</p>
                    <p><strong>Title:</strong> {badge.title}</p>
                    <p><strong>Type:</strong> <Badge status={badge.type} /></p>
                    <p><strong>File Type:</strong> {badge.file_type}</p>
                    <p><strong>Description:</strong> {badge.description}</p>
                    {badge.feedback && <p><strong>Feedback:</strong> {badge.feedback}</p>}
                    <p><strong>Issuer:</strong> {badge.company?.name ?? '-'}</p>
                    <p><strong>Issued At:</strong> {formatDate(badge.issued_at)}</p>
                    <p><strong>Verification Hash:</strong> {badge.verification_hash}</p>

                    {badge.file_path && (
                        <div style={{ marginTop: 16 }}>
                            {badge.file_type === 'image' && (
                                <img
                                    src={imageUrl(badge.file_path)}
                                    alt="Badge preview"
                                    style={{ width: '100%', maxWidth: 500, height: 'auto', border: '1px solid #ddd', borderRadius: 8, display: 'block', margin: '0 auto' }}
                                />
                            )}
                            {badge.file_type === 'pdf' && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9em', color: '#666', marginBottom: 8 }}>
                                    📄 PDF file — click download below to view.
                                </div>
                            )}
                            <Button variant="secondary" size="sm" onClick={downloadBadge} style={{ marginTop: 8 }}>
                                Download Badge File
                            </Button>
                        </div>
                    )}
                </Card>
            )}
        </>
    );
}
