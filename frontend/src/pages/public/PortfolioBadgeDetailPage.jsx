import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import { Alert, Badge, Button, Card, PageHeader } from '../../components/ui';

export default function PortfolioBadgeDetailPage() {
    const { student_id, badge_id } = useParams();
    const navigate = useNavigate();
    const [badge, setBadge] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    const imageUrl = (filePath) => {
        if (!filePath) return null;
        const base = import.meta.env.VITE_API_URL || '';
        const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
        const apiBase = cleanBase.replace(/\/api$/, '');
        const cleanPath = filePath.replace(/^\//, '');
        return `${apiBase}/storage/${cleanPath}`;
    };

    const downloadBadge = async () => {
        try {
            const res = await client.get(`/public/portfolio/${student_id}/${badge_id}/download`, {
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
            const fallbackName = `badge_${badge_id}.${ext}`;
            link.setAttribute('download', filenameMatch ? filenameMatch[1].replace(/['"]/g, '') : fallbackName);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    useEffect(() => {
        let isMounted = true;
        const loadBadge = async () => {
            try {
                const res = await client.get(`/public/portfolio/${student_id}/${badge_id}`);
                if (isMounted) {
                    setBadge(res.data.data);
                    setError('');
                }
            } catch (err) {
                if (isMounted) setError(parseApiError(err).message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        loadBadge();
        return () => { isMounted = false; };
    }, [student_id, badge_id]);

    if (loading) return <div className="empty-state">Loading...</div>;
    if (error) return <div className="empty-state">{error}</div>;
    if (!badge) return <div className="empty-state">Badge not found.</div>;

    return (
        <>
            <div style={{ marginTop: 16 }}>
                <PageHeader
                    center
                    title={badge.title}
                    breadcrumbs={[
                        { label: 'Portfolio', to: `/portfolio/${student_id}` },
                        { label: badge.title },
                    ]}
                />
            </div>
            {error && <Alert>{error}</Alert>}
            <div style={{ padding: 16, maxWidth: 800, margin: '0 auto' }}>
                <Card title="Achievement Verified">
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, alignItems: 'start' }}>
                        <div>
                            <p><strong>Badge ID:</strong> {badge.id}</p>
                            <p><strong>Title:</strong> {badge.title}</p>
                            <p><strong>Type:</strong> <Badge status={badge.type} /></p>
                            <p><strong>File Type:</strong> {badge.file_type}</p>
                            <p><strong>Description:</strong> {badge.description}</p>
                            {badge.feedback && <p><strong>Feedback:</strong> {badge.feedback}</p>}
                            <p><strong>Issuer:</strong> {badge.company?.name ?? '-'}</p>
                            <p><strong>Issued At:</strong> {formatDate(badge.issued_at)}</p>
                            <p><strong>Verification Hash:</strong> {badge.verification_hash}</p>
                        </div>
                        <div>
                            {badge.file_path && badge.file_type === 'image' && (
                                <img
                                    src={imageUrl(badge.file_path)}
                                    alt={badge.title}
                                    style={{ width: '100%', maxWidth: 400, height: 'auto', border: '1px solid #ddd', borderRadius: 8, display: 'block', margin: '0 auto' }}
                                />
                            )}
                            {badge.file_path && badge.file_type === 'pdf' && (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 20, background: '#f5f5f5', borderRadius: 8 }}>
                                    <span style={{ fontSize: 24 }}>📄</span>
                                    <span style={{ color: '#666' }}>PDF Certificate</span>
                                </div>
                            )}
                            {!badge.file_path && (
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 20, background: '#f5f5f5', borderRadius: 8, color: '#999' }}>
                                    No image available
                                </div>
                            )}
                            {badge.file_path && (
                                <Button variant="secondary" size="sm" onClick={downloadBadge} style={{ marginTop: 12 }}>
                                    Download Badge File
                                </Button>
                            )}
                        </div>
                    </div>
                    <div style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid #eee', fontSize: 12, color: '#666' }}>
                        <strong>Verify this badge:</strong> <a href={`/verify/${badge.verification_hash}`} target="_blank" rel="noopener noreferrer" style={{ color: '#0066cc', textDecoration: 'underline', marginLeft: 6 }}>{window.location.origin}/verify/{badge.verification_hash}</a>
                    </div>
                </Card>
            </div>
        </>
    );
}
