import {useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Badge, Button, Card,
} from '../../components/ui';
import ProgressLogList from './ProgressLogList';
import {formatDateTime} from '../../utils/format';
import ProgressLogPopup from "./ProgressLogPopup.jsx";

export default function TaskDetailPage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice] = useState('');
    const [popupOpen, setPopupOpen] = useState(false);
    const [logsKey, setLogsKey] = useState(0);
    const [receipts, setReceipts] = useState([]);
    const [receiptsLoading, setReceiptsLoading] = useState(false);

    useEffect(() => {
        let isMounted = true;

        const fetchTask = async () => {
            try {
                const res = await client.get(`/student/tasks/${id}`);
                if (isMounted) {
                    setData(res.data.data);
                    setError('');
                }
            } catch (err) {
                if (isMounted) setError(parseApiError(err).message);
            } finally {
                if (isMounted) setLoading(false);
            }
        };

        const loadReceipts = async () => {
            setReceiptsLoading(true);
            try {
                const res = await client.get(`/student/tasks/${id}/receipts`);
                if (isMounted) {
                    setReceipts(res.data.data.items || []);
                }
            } catch {
                if (isMounted) setReceipts([]);
            } finally {
                if (isMounted) setReceiptsLoading(false);
            }
        };

        fetchTask();
        loadReceipts();

        return () => {
            isMounted = false;
        };
    }, [id]);

    const handleLogCreated = () => {
        setPopupOpen(false);
        setLogsKey((k) => k + 1);
        client.get(`/student/tasks/${id}`)
            .then((res) => setData(res.data.data))
            .catch((err) => setError(parseApiError(err).message));
    };

    const downloadReceipt = async (receiptId) => {
        try {
            const res = await client.get(`/student/receipts/${receiptId}/download`, {
                responseType: 'blob',
            });
            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            const disposition = res.headers['content-disposition'] || '';
            const filenameMatch = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
            link.setAttribute('download', filenameMatch ? filenameMatch[1].replace(/['"]/g, '') : `receipt-${receiptId}`);
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setError(parseApiError(err).message);
        }
    };

    if (loading) return <div className="empty-state">Loading...</div>;
    if (!data) return <div className="empty-state">Task not found.</div>;

    const isLocked = data?.status === 'submitted' || data?.status === 'approved';
    const isWorkerInactive = data?.worker?.status === 'inactive';
    const canSubmitOrLog = data?.status !== 'submitted' && data?.status !== 'approved' && data?.status !== 'cancelled' && !isWorkerInactive;

    return (
        <>
            <div style={{display: 'flex', alignItems: 'start', gap: 24, marginBottom: 16}}>
                <div style={{flex: 1, minWidth: 0}}>
                    <h1 style={{margin: 0, fontSize: '1.5rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                        Task detail - {data.id}: {data.title}
                    </h1>
                    <p style={{margin: 4, fontSize: '0.9em', color: '#666'}}>
                        Client: {data.order?.client_name ?? '-'}
                    </p>
                </div>
                <div style={{display: 'flex', alignItems: 'center', gap: 40, flexShrink: 0}}>
                    <Badge status={data.status}/>
                    <div style={{width: 120, minWidth: 70}}>
                        <div style={{display: 'flex', alignItems: 'center', gap: 8}}>
                            <div style={{flex: 1, height: 12, background: '#e5e7e5', borderRadius: 4, overflow: 'hidden'}}>
                                <div
                                    style={{
                                        height: '100%',
                                        width: `${data.progress_percent}%`,
                                        background: data.progress_percent >= 100 ? '#10b981' : '#3b82f6',
                                        transition: 'width 0.3s ease',
                                    }}
                                />
                            </div>
                            <span style={{fontSize: '0.85em', fontWeight: 600, minWidth: 30, textAlign: 'right'}}>{data.progress_percent}%</span>
                        </div>
                    </div>
                    <Button variant="secondary" size="sm" onClick={() => navigate(-1)}>Back</Button>
                </div>
            </div>

            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <div style={{display: 'flex', gap: 20, flexWrap: 'wrap'}}>
                <div style={{width: '24%', minWidth: 200}}>
                    <Card title="Dispatch Info">
                        <p><strong>Dispatch Date:</strong> {data.dispatch_date ?? '-'}</p>
                        <p style={{wordBreak: 'break-word'}}><strong>Dispatch Notes:</strong> {data.dispatch_notes ?? '-'}</p>
                    </Card>
                </div>

                <div style={{width: '24%', minWidth: 200}}>
                    <Card title="Submit History">
                        {data.submitted_at ? (
                            <>
                                <p><strong>Submit Date:</strong> {formatDateTime(data.submitted_at)}</p>
                                <p style={{wordBreak: 'break-word'}}><strong>Student Notes:</strong> {data.student_notes ?? '-'}</p>
                            </>
                        ) : (
                            <div className="empty-state">Not submitted yet.</div>
                        )}
                    </Card>
                </div>

                <div style={{width: '48%', minWidth: 280}}>
                    <Card title="Review History">
                        {data.reviews && data.reviews.length > 0 ? (
                            <table style={{width: '100%', borderCollapse: 'collapse'}}>
                                <thead>
                                <tr>
                                    <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Decision</th>
                                    <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Feedback</th>
                                    <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Rating</th>
                                    <th style={{textAlign: 'left', padding: 8, borderBottom: '1px solid #ddd'}}>Reviewed At</th>
                                </tr>
                                </thead>
                                <tbody>
                                {data.reviews.map((r) => (
                                    <tr key={r.id}>
                                        <td style={{padding: 8, borderBottom: '1px solid #ddd'}}><Badge status={r.decision}/></td>
                                        <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{r.feedback}</td>
                                        <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{r.rating ?? '-'}</td>
                                        <td style={{padding: 8, borderBottom: '1px solid #ddd'}}>{r.reviewed_at ? formatDateTime(r.reviewed_at) : '-'}</td>
                                    </tr>
                                ))}
                                </tbody>
                            </table>
                        ) : (
                            <div className="empty-state">No reviews yet.</div>
                        )}
                    </Card>
                </div>
            </div>

            <div style={{height: 16}}/>
            <Card title="Receipts for This Task">
                {receiptsLoading ? (
                    <div className="empty-state">Loading receipts...</div>
                ) : receipts.length === 0 ? (
                    <div className="empty-state">No receipts for this task yet.</div>
                ) : (
                    <div style={{display: 'flex', flexDirection: 'column', gap: 6}}>
                        {receipts.map((r) => (
                            <div
                                key={r.id}
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    padding: 8,
                                    border: '1px solid #e5e7e5',
                                    borderRadius: 4,
                                    background: '#fafafa',
                                    cursor: 'pointer',
                                }}
                                onClick={() => navigate(`/student/receipts/${r.id}`)}
                            >
                                <div style={{flex: 1, minWidth: 0, marginRight: 12}}>
                                    <p style={{margin: 0, fontSize: '0.9em', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                                        {r.description ?? 'No description'}
                                    </p>
                                    <p style={{margin: 2, fontSize: '0.85em', color: '#6B7280'}}>
                                        RM {Number(r.amount || 0).toFixed(2)} · {r.expense_date ?? '-'}
                                    </p>
                                </div>
                                <div style={{display: 'flex', gap: 6, alignItems: 'center'}}>
                                    <Badge status={r.status} />
                                    <Button
                                        size="sm"
                                        variant="secondary"
                                        onClick={(e) => {
                                            e.stopPropagation();
                                            downloadReceipt(r.id);
                                        }}
                                        title="Download receipt file"
                                    >
                                        Download
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </Card>

            <div style={{height: 16}}/>

            <div style={{display: 'flex', gap: 24, flexWrap: 'wrap'}}>
                <div style={{flex: canSubmitOrLog ? 1 : 1, minWidth: 280, width: canSubmitOrLog ? '50%' : '100%'}}>
                    <ProgressLogList assignmentId={id} isStudent key={logsKey}/>
                </div>
                {canSubmitOrLog && (
                    <div style={{flex: 0, minWidth: 200, maxWidth: 260}}>
                        <Card title="Actions">
                            <div style={{display: 'flex', flexDirection: 'column', gap: 8}}>
                                {!isWorkerInactive && (
                                    <Button variant="secondary" onClick={() => navigate(`/student/tasks/${id}/submit`)}
                                            disabled={isLocked}
                                            title={isLocked ? 'Progress must be 100% to submit' : undefined}>
                                        Submit Work
                                    </Button>
                                )}
                                {!isWorkerInactive && canSubmitOrLog && (
                                    <Button variant="secondary" onClick={() => navigate(`/student/tasks/${id}/receipts`)}
                                            title="Submit expense receipt for this task">
                                        Submit Receipt
                                    </Button>
                                )}
                                {!isWorkerInactive && (
                                    <Button variant="primary" onClick={() => setPopupOpen(true)}>
                                        Add Progress Logs
                                    </Button>
                                )}
                                {isWorkerInactive && (
                                    <div style={{padding: 8, background: '#fef2f2', borderRadius: 4, color: '#991b1b', fontSize: '0.9em'}}>
                                        Worker terminated — view only mode.
                                    </div>
                                )}
                            </div>
                        </Card>
                    </div>
                )}
            </div>

            {!isWorkerInactive && popupOpen && (
                <ProgressLogPopup
                    assignmentId={id}
                    isOpen={popupOpen}
                    onClose={() => setPopupOpen(false)}
                    onLogCreated={handleLogCreated}
                />
            )}
        </>
    );
}