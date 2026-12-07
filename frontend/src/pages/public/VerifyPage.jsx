import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import { Badge, Card, PageHeader } from '../../components/ui';

export default function VerifyPage() {
    const { hash } = useParams();
    const [badge, setBadge] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;
        const loadBadge = async () => {
            try {
                const res = await client.get(`/badges/${hash}/verify`);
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
    }, [hash]);

    if (loading) return (
        <div style={{ textAlign: 'center', padding: 40 }}>
            <div className="empty-state">Verifying badge...</div>
        </div>
    );
    if (error) return (
        <div style={{ textAlign: 'center', padding: 40 }}>
            <div className="empty-state">{error}</div>
        </div>
    );
    if (!badge) return (
        <div style={{ textAlign: 'center', padding: 40 }}>
            <div className="empty-state">Badge not found.</div>
        </div>
    );

    return (
        <div style={{ padding: 24, maxWidth: 800, margin: '0 auto' }}>
            <div style={{ textAlign: 'center', marginBottom: 24 }}>
                <PageHeader
                    center
                    title={badge.title}
                />
                <Badge status={badge.type} />
            </div>

            <Card title="Credential Verification">
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, alignItems: 'start' }}>
                    <div>
                        <p style={{ color: badge.status === 'valid' ? '#166534' : '#b42318', fontWeight: 600, fontSize: 16 }}>
                            {badge.status === 'revoked'
                                ? 'Verification result: Revoked — this credential is no longer valid.'
                                : badge.status === 'valid'
                                    ? 'Verification successful: Talentry found this active credential record. This does not cryptographically validate a downloaded file.'
                                    : 'A record was found, but its verification status is unavailable. Contact the issuer.'}
                        </p>
                        <p><strong>Verification Status:</strong> <Badge status={badge.status || 'unknown'} /></p>
                        <p><strong>Title:</strong> {badge.title}</p>
                        <p><strong>Type:</strong> {badge.type}</p>
                        <p><strong>File Type:</strong> {badge.file_type}</p>
                        <p><strong>Description:</strong> {badge.description}</p>
                        <p><strong>Issuer:</strong> {badge.company?.name ?? '-'}</p>
                        <p><strong>Holder:</strong> {badge.student?.name ?? '-'}</p>
                        <p><strong>Issued At:</strong> {formatDate(badge.issued_at)}</p>
                        {badge.status === 'revoked' && (
                            <p><strong>Revoked At:</strong> {formatDate(badge.revoked_at)}</p>
                        )}
                        <p><strong>Verification Code:</strong> {hash}</p>
                    </div>
                    <div>
                        {badge.file_url && badge.file_type === 'image' && (
                            <img
                                src={badge.file_url}
                                alt={badge.title}
                                style={{ width: '100%', maxWidth: 400, height: 'auto', border: '1px solid #ddd', borderRadius: 8, display: 'block', margin: '0 auto' }}
                            />
                        )}
                        {badge.file_url && badge.file_type === 'pdf' && (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 20, background: '#f5f5f5', borderRadius: 8 }}>
                                <span style={{ fontSize: 24 }}>📄</span>
                                <span style={{ color: '#666' }}>PDF Certificate</span>
                            </div>
                        )}
                        {!badge.file_url && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 20, background: '#f5f5f5', borderRadius: 8, color: '#999' }}>
                                No image available
                            </div>
                        )}
                    </div>
                </div>
            </Card>
        </div>
    );
}
