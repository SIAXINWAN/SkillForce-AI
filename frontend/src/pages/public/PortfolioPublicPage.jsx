import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import { Alert, Badge, PageHeader } from '../../components/ui';

export default function PortfolioPublicPage() {
    const { student_id } = useParams();
    const navigate = useNavigate();
    const [studentName, setStudentName] = useState('');
    const [badges, setBadges] = useState([]);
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

    const load = useCallback(async () => {
        try {
            const res = await client.get(`/public/portfolio/${student_id}`);
            const items = res.data.data?.items || [];
            setBadges(items);
            if (items.length > 0) {
                setStudentName(items[0].student?.name ?? 'Student');
            } else {
                setStudentName('Student');
            }
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [student_id]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    return (
        <>
            <PageHeader center title={`Portfolio — ${studentName}`} />
            {error && <Alert>{error}</Alert>}
            <div style={{ padding: 16 }}>
                {loading ? (
                    <div className="empty-state">Loading...</div>
                ) : badges.length === 0 ? (
                    <div className="empty-state">No achievements yet.</div>
                ) : (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 20 }}>
                        {badges.map((b) => (
                            <div
                                key={b.id}
                                style={{
                                    border: '1px solid #ddd',
                                    borderRadius: 10,
                                    padding: 16,
                                    cursor: 'pointer',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    gap: 12,
                                }}
                                onClick={() => navigate(`/portfolio/${student_id}/${b.id}`)}
                            >
                                {b.file_path && b.file_type === 'image' && (
                                    <img
                                        src={imageUrl(b.file_path)}
                                        alt={b.title}
                                        style={{
                                            width: '100%',
                                            height: 200,
                                            objectFit: 'cover',
                                            borderRadius: 8,
                                            border: '1px solid #eee',
                                        }}
                                    />
                                )}
                                {!b.file_path || b.file_type !== 'image' ? (
                                    <div style={{
                                        width: '100%',
                                        height: 200,
                                        background: '#f5f5f5',
                                        borderRadius: 8,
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
                                <div style={{ fontWeight: 700, fontSize: 16, color: '#111' }}>{b.title}</div>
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
                <div style={{ marginTop: 20, padding: 16, background: '#f8f9fa', borderRadius: 8, fontSize: 13, color: '#666' }}>
                    <strong>Share this portfolio:</strong> <br />
                    <span style={{ wordBreak: 'break-all' }}>{window.location.origin}/portfolio/{student_id}</span>
                </div>
            </div>
        </>
    );
}
