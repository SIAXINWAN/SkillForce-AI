import {useCallback, useEffect, useState} from 'react';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {Button, Card} from '../../components/ui';
import {formatDateTime} from '../../utils/format';

export default function ProgressLogList({assignmentId, isStudent}) {
    const [logs, setLogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [imageUrls, setImageUrls] = useState({});

    const loadLogs = useCallback(async () => {
        try {
            setLoading(true);
            const res = await client.get(`/student/tasks/${assignmentId}/progress-log`);
            const logs = res.data.data.items || [];
            setLogs(logs);

            // Fetch image blobs for all image-type files
            const urls = {};
            for (const log of logs) {
                if (log.files) {
                    for (const f of log.files) {
                        if (f.mime_type.startsWith('image/') && !urls[f.id]) {
                            const fileRes = await client.get(`/student/proof-files/${f.id}`, {
                                responseType: 'blob',
                            });
                            urls[f.id] = URL.createObjectURL(fileRes.data);
                        }
                    }
                }
            }
            setImageUrls(urls);
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [assignmentId]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        loadLogs();
    }, [loadLogs]);

    useEffect(() => {
        return () => {
            Object.values(imageUrls).forEach((url) => URL.revokeObjectURL(url));
        };
    }, [imageUrls]);

    const downloadFile = async (fileId, fileName) => {
        try {
            const res = await client.get(`/student/proof-files/${fileId}`, {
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

    const [expandedFiles, setExpandedFiles] = useState({});

    const toggleFile = (fileId) => {
        setExpandedFiles((prev) => ({
            ...prev,
            [fileId]: !prev[fileId],
        }));
    };

    const renderFile = (file) => {
        const isImage = file.mime_type.startsWith('image/');
        const src = isImage ? imageUrls[file.id] : null;
        const isExpanded = expandedFiles[file.id];
        return (
            <div key={file.id}
                 style={{display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.85em', marginBottom: 4}}>
                <div style={{width: '75%'}}>
                    {isExpanded && isImage && src ? (
                        <img src={src} alt={file.name} style={{
                            width: '100%',
                            maxWidth: 250,
                            height: 'auto',
                            objectFit: 'cover',
                            borderRadius: 3,
                            border: '1px solid #ddd'
                        }}/>
                    ) : null}
                    <span title={file.name} style={{
                        maxWidth: '75%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                        display: 'block',
                        marginBottom: 4
                    }}>{file.name}</span>
                    {isExpanded ? (
                        <Button size="sm" variant="secondary" onClick={() => toggleFile(file.id)}>▲ Collapse</Button>
                    ) : (
                        <Button size="sm" variant="secondary" onClick={() => toggleFile(file.id)}>▼ Expand</Button>
                    )}
                    <Button size="sm" variant="secondary"
                            onClick={() => downloadFile(file.id, file.name)}>Download</Button>
                </div>
            </div>
        );
    };

    const renderProgressBar = (percent) => {
        if (percent === null) return '-';
        return (
            <div style={{display: 'flex', alignItems: 'center', gap: 8, marginTop: 2}}>
                <div style={{flex: 1, height: 8, background: '#e5e7e5', borderRadius: 4, overflow: 'hidden'}}>
                    <div
                        style={{
                            height: '100%',
                            width: `${percent}%`,
                            background: percent >= 100 ? '#10b981' : '#3b82f6',
                            transition: 'width 0.3s ease',
                        }}
                    />
                </div>
                <span style={{fontSize: '0.85em', fontWeight: 600, minWidth: 30, textAlign: 'right'}}>{percent}%</span>
            </div>
        );
    };

    if (loading) return <div className="empty-state">Loading logs...</div>;
    if (error) return <div className="empty-state">{error}</div>;

    return (
        <Card title="Progress Logs">
            {logs.length === 0 ? (
                <div className="empty-state">No progress logs yet.</div>
            ) : (
                <div style={{display: 'flex', flexDirection: 'column', gap: 12}}>
                    {logs.map((log, index) => (
                        <div
                            key={log.id}
                            style={{
                                border: '1px solid #e5e7e5',
                                borderRadius: 8,
                                padding: 14,
                                background: '#fafafa',
                                marginBottom: 0,
                            }}
                        >
                            <div style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'flex-start',
                                gap: 12,
                                marginBottom: 6
                            }}>
                                <div style={{flex: 1, minWidth: 0}}>
                                    {log.progress_percent !== null ? (
                                        <div style={{display: 'flex', alignItems: 'baseline', gap: 6}}>
                                            <span style={{
                                                fontWeight: 600,
                                                color: '#6b7280',
                                                fontSize: '0.95em'
                                            }}>{logs.length - index}.</span>
                                            <span style={{
                                                fontSize: '0.95em',
                                                fontWeight: 700,
                                                color: '#111827'
                                            }}>{log.caption ?? ''}</span>
                                        </div>
                                    ) : (
                                        <div style={{display: 'flex', alignItems: 'baseline', gap: 6}}>
                                            <span style={{
                                                fontWeight: 600,
                                                color: '#6b7280',
                                                fontSize: '0.95em'
                                            }}>{logs.length - index}.</span>
                                            <span style={{
                                                fontSize: '0.95em',
                                                fontWeight: 700,
                                                color: '#111827'
                                            }}>{log.caption ?? ''}</span>
                                        </div>
                                    )}
                                </div>
                                {log.progress_percent !== null && (
                                    <div style={{width: 120, minWidth: 80, marginTop: 4, textAlign: 'right'}}>
                                        {renderProgressBar(log.progress_percent)}
                                        <span style={{
                                            fontSize: '0.8em',
                                            color: '#6b7280',
                                            display: 'block',
                                            marginTop: 2
                                        }}>
                                         {formatDateTime(log.created_at)}
                                        </span>
                                    </div>
                                )}
                            </div>
                            {log.private_note && isStudent && (
                                <div style={{
                                    marginTop: 8,
                                    padding: 8,
                                    background: '#f3f4f6',
                                    borderRadius: 6,
                                    fontSize: '0.95em',
                                    color: '#374151'
                                }}>
                                    <span style={{
                                        wordBreak: 'break-word',
                                        overflowWrap: 'break-word'
                                    }}>{log.private_note}</span>
                                </div>
                            )}
                            {log.files && log.files.length > 0 && (
                                <div style={{marginTop: 10}}>
                                    <div style={{display: 'flex', gap: 10, marginBottom: 6}}>
                                        <span
                                            style={{fontWeight: 600, color: '#4b5563', fontSize: '0.9em'}}>Files:</span>
                                        {log.files.map((f) => renderFile(f))}
                                    </div>
                                </div>
                            )}
                            {!log.files || log.files.length === 0 ? (
                                <div style={{marginTop: 10, fontSize: '0.8em', color: '#9ca3af'}}>No files.</div>
                            ) : null}
                        </div>
                    ))}
                </div>
            )}
        </Card>
    );
}
