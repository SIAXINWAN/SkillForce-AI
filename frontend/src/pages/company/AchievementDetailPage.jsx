import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import {
    Alert, Badge, Button, Card, DetailPageShell, PageHeader,
} from '../../components/ui';

export default function AchievementDetailPage() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { data: achievement, isLoading, isError, error: queryError, refetch } = useQuery({
        queryKey: ['company-achievement', id],
        queryFn: async () => (await client.get(`/company/badges/${id}`)).data.data,
    });
    const [error, setError] = useState('');
    const achievementLabel = achievement?.type === 'certificate' ? 'Certificate' : 'Badge';
    const achievementListPath = '/company/badges';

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

    const revokeAchievement = async () => {
        if (!window.confirm('Revoke this credential? Public verification will show that it is no longer valid.')) {
            return;
        }

        try {
            await client.patch(`/company/badges/${id}/revoke`);
            setError('');
            await refetch();
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    const deleteAchievement = async () => {
        if (!window.confirm('Permanently delete this credential? It will be removed from the student portfolio and public verification.')) return;
        try {
            await client.delete(`/company/badges/${id}`);
            navigate(achievementListPath, { replace: true });
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    if (isLoading || isError || !achievement) return <DetailPageShell isLoading={isLoading} isError={isError || (!isLoading && !achievement)} error={isError ? parseApiError(queryError).message : 'Achievement not found.'} onRetry={refetch} />;

    return (
        <>
            <PageHeader
                title="Achievement Detail"
                breadcrumbs={[
                    { label: achievement?.type === 'certificate' ? 'Certificates' : 'Badges', to: `${achievementListPath}?type=${achievement?.type === 'certificate' ? 'certificate' : 'badge'}` },
                    { label: achievement.title || 'Achievement Detail' },
                ]}
            />
            <Alert>{error}</Alert>

            <Card title="Achievement Details">
                <p><strong>Achievement ID:</strong> {achievement.id}</p>
                <p><strong>Title:</strong> {achievement.title}</p>
                <p><strong>Type:</strong> <Badge status={achievement.type} /></p>
                <p><strong>Status:</strong> <Badge status={achievement.status} /></p>
                <p><strong>File Type:</strong> {achievement.file_type}</p>
                <p><strong>Description:</strong> {achievement.description}</p>
                {achievement.feedback && <p><strong>Feedback:</strong> {achievement.feedback}</p>}
                <p><strong>Worker:</strong> {achievement.student?.name ?? '-'}</p>
                <p><strong>Company:</strong> {achievement.company?.name ?? '-'}</p>
                {achievement.assignment && (
                    <p><strong>Assignment:</strong> {achievement.assignment.title}</p>
                )}
                <p><strong>Issued At:</strong> {formatDate(achievement.issued_at)}</p>
                <p><strong>Verification Code:</strong> {achievement.verification_hash}</p>
                {achievement.status === 'revoked' ? (
                    <p><strong>Revoked At:</strong> {formatDate(achievement.revoked_at)}</p>
                ) : (
                    <Button variant="danger" onClick={revokeAchievement}>
                        Revoke Credential
                    </Button>
                )}
                <Button variant="danger" onClick={deleteAchievement} style={{ marginLeft: 8 }}>
                    Delete Credential
                </Button>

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
