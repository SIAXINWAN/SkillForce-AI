import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import {
    Alert, Badge, Button, Card, PageHeader,
} from '../../components/ui';

export default function AchievementDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const [achievement, setAchievement] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;
        const loadAchievement = async () => {
            try {
                const res = await client.get(`/company/badges/${id}`);
                if (isMounted) {
                    setAchievement(res.data.data);
                    setError('');
                }
            } catch (err) {
                if (isMounted) setError(parseApiError(err).message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        loadAchievement();
        return () => { isMounted = false; };
    }, [id]);

    const imageUrl = (filePath) => {
        if (!filePath) return null;
        const base = import.meta.env.VITE_API_URL || '';
        const cleanBase = base.endsWith('/') ? base.slice(0, -1) : base;
        const apiBase = cleanBase.replace(/\/api$/, '');
        const cleanPath = filePath.replace(/^\//, '');
        return `${apiBase}/storage/${cleanPath}`;
    };

    const downloadAchievement = async () => {
        try {
            const res = await client.get(`/company/badges/${id}/download`, {
                responseType: 'blob',
                headers: { Accept: '*/*' },
            });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            const disposition = res.headers['content-disposition'] || '';
            const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
            const ext = achievement?.file_path && achievement.file_path.includes('.')
                ? '.' + achievement.file_path.split('.').pop()
                : '';
            const fallbackName = `achievement_${id}.${ext}`;
            link.setAttribute('download', filenameMatch ? filenameMatch[1].replace(/['"]/g, '') : fallbackName);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    if (loading) return <div className="empty-state">Loading...</div>;
    if (error) return <div className="empty-state">{error}</div>;
    if (!achievement) return <div className="empty-state">Achievement not found.</div>;

    return (
        <>
            <PageHeader
                title="Achievement Detail"
                breadcrumbs={[
                    { label: 'Badges', to: '/company/badges' },
                    { label: achievement.title || 'Achievement Detail' },
                ]}
            />
            <Alert>{error}</Alert>

            <Card title="Achievement Details">
                <p><strong>Achievement ID:</strong> {achievement.id}</p>
                <p><strong>Title:</strong> {achievement.title}</p>
                <p><strong>Type:</strong> <Badge status={achievement.type} /></p>
                <p><strong>File Type:</strong> {achievement.file_type}</p>
                <p><strong>Description:</strong> {achievement.description}</p>
                {achievement.feedback && <p><strong>Feedback:</strong> {achievement.feedback}</p>}
                <p><strong>Worker:</strong> {achievement.student?.name ?? '-'}</p>
                <p><strong>Company:</strong> {achievement.company?.name ?? '-'}</p>
                {achievement.assignment && (
                    <p><strong>Assignment:</strong> {achievement.assignment.title}</p>
                )}
                <p><strong>Issued At:</strong> {achievement.issued_at ? achievement.issued_at.slice(0, 10) : '-'}</p>
                <p><strong>Verification Hash:</strong> {achievement.verification_hash}</p>

                {achievement.file_path && (
                    <div style={{ marginTop: 16 }}>
                        {achievement.file_type === 'image' && (
                            <img
                                src={achievement.file_url || imageUrl(achievement.file_path)}
                                alt="Achievement"
                                style={{ width: '100%', maxWidth: 400, height: 'auto', border: '1px solid #ddd', borderRadius: 8, display: 'block', margin: '0 auto' }}
                            />
                        )}
                        {achievement.file_type === 'pdf' && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.9em', color: '#666', marginBottom: 8 }}>
                                📄 PDF file — click download below to view.
                            </div>
                        )}
                        <Button variant="secondary" size="sm" onClick={downloadAchievement} style={{ marginTop: 8 }}>
                            Download Achievement File
                        </Button>
                    </div>
                )}
            </Card>
        </>
    );
}
