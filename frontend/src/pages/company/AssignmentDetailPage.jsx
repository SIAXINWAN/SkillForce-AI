import {useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {Alert, Badge, Button, Card, PageHeader} from '../../components/ui';

export default function AssignmentDetailPage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const [assignment, setAssignment] = useState(null);
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            try {
                const [aRes, lRes] = await Promise.all([
                    client.get(`/company/assignments/${id}`),
                    client.get(`/company/assignments/${id}/progress-log`),
                ]);
                if (isMounted) {
                    setAssignment(aRes.data.data);
                    setLogs(lRes.data.data.items || []);
                    setError('');
                }
            } catch (err) {
                if (isMounted) setError(parseApiError(err).message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };
        load();
        return () => {
            isMounted = false;
        };
    }, [id]);

    const downloadFile = async (fileId, fileName) => {
        try {
            const res = await client.get(`/company/proof-files/${fileId}`, {
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', fileName);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };
        
    if (loading) return <div className="empty-state">Loading...</div>;
    if (!assignment) return <div className="empty-state">Assignment not found.</div>;

    return (
        <>
            <PageHeader title="Assignment Detail" action={<Button onClick={() => navigate(-1)}>Back</Button>}/>
            <Alert>{error}</Alert>

            <Card title="Assignment Information">
                <p><strong>Assignment ID:</strong> {assignment.id}</p>
                <p><strong>Title:</strong> {assignment.title}</p>
                <p><strong>Details:</strong> {assignment.details}</p>
                <p><strong>Status:</strong> <Badge status={assignment.status}/></p>
                <p><strong>Progress:</strong> {assignment.progress_percent}%</p>
                <p><strong>Dispatch Date:</strong> {assignment.dispatch_date ?? '-'}</p>
                <p><strong>Student Notes:</strong> {assignment.student_notes ?? '-'}</p>
                <p><strong>Client
                    Order:</strong> {assignment.clientOrder?.title ?? '-'} ({assignment.clientOrder?.client_name ?? '-'})
                </p>
                <p>
                    <strong>Student:</strong> {assignment.worker?.student_name ?? '-'} ({assignment.worker?.status ?? '-'})
                </p>
            </Card>

            <div style={{height: 16}}/>

            <Card title="Progress Logs">
                {logs.length === 0 ? (
                    <div className="empty-state">No progress logs yet.</div>
                ) : (
                    <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
                        {logs.map((log) => (
                            <div
                                key={log.id}
                                style={{
                                    border: '1px solid #e5e7e5',
                                    borderRadius: 6,
                                    padding: 12,
                                    background: '#fafafa',
                                    marginBottom: 0,
                                }}
                            >
                                <div style={{
                                    display: 'flex',
                                    justifyContent: 'space-between',
                                    alignItems: 'flex-start',
                                    gap: 12,
                                    marginBottom: 4
                                }}>
                                    <div style={{flex: 1, minWidth: 0}}>
                                        <span style={{
                                            fontWeight: 600,
                                            color: '#6b7280',
                                            fontSize: '0.9em'
                                        }}>{logs.length - (logs.indexOf(log))}.</span>{' '}
                                        <span style={{
                                            fontSize: '0.95em',
                                            fontWeight: 700,
                                            color: '#111827'
                                        }}>{log.caption ?? ''}</span>
                                    </div>
                                    {log.progress_percent !== null && (
                                        <div style={{width: 100, minWidth: 70, textAlign: 'right'}}>
                                            <span style={{
                                                fontSize: '0.9em',
                                                fontWeight: 600,
                                                color: '#111827'
                                            }}>{log.progress_percent}%</span>
                                        </div>
                                    )}
                                </div>
                                {log.private_note && (
                                    <div style={{
                                        marginTop: 6,
                                        padding: 6,
                                        background: '#f3f4f6',
                                        borderRadius: 6,
                                        fontSize: '0.9em',
                                        color: '#374151'
                                    }}>
                                        <span style={{fontWeight: 600, color: '#4b5563', marginRight: 6}}>Note:</span>
                                        <span style={{
                                            wordBreak: 'break-word',
                                            overflowWrap: 'break-word'
                                        }}>{log.private_note}</span>
                                    </div>
                                )}
                                {log.files && log.files.length > 0 && (
                                    <div style={{marginTop: 6}}>
                                        <span
                                            style={{fontWeight: 600, color: '#4b5563', fontSize: '0.9em'}}>Files:</span>
                                        <div style={{display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4}}>
                                            {log.files.map((f) => (
                                                <div key={f.id} style={{
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    gap: 4,
                                                    fontSize: '0.85em'
                                                }}>
                                                    {f.mime_type.startsWith('image/') ? (
                                                        <img
                                                            src={`/api/company/proof-files/${f.id}`}
                                                            alt={f.name}
                                                            style={{
                                                                width: 28,
                                                                height: 28,
                                                                objectFit: 'cover',
                                                                borderRadius: 3,
                                                                border: '1px solid #ddd'
                                                            }}
                                                        />
                                                    ) : (
                                                        <span style={{fontSize: '1.3em'}}>📄</span>
                                                    )}
                                                    <span title={f.name} style={{
                                                        maxWidth: 100,
                                                        overflow: 'hidden',
                                                        textOverflow: 'ellipsis',
                                                        whiteSpace: 'nowrap'
                                                    }}>{f.name}</span>
                                                    <Button size="sm" variant="secondary"
                                                            onClick={() => downloadFile(f.id, f.name)}>Download</Button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </Card>
        </>
    );
}