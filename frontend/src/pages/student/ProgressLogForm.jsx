import {useEffect, useState} from 'react';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {Alert, Button, Input, Textarea} from '../../components/ui';

export default function ProgressLogForm({assignmentId, currentProgress = 0, taskStatus = '', isStudent, onLogCreated}) {
    const [progress, setProgress] = useState('');
    const [minProgress, setMinProgress] = useState(0);
    const [lastProgress, setLastProgress] = useState(null);
    const [caption, setCaption] = useState('');
    const [privateNote, setPrivateNote] = useState('');
    const [files, setFiles] = useState([]);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');

    const MAX_FILES = 5;
    const MAX_FILE_SIZE = 5 * 1024 * 1024;

    // Use the assignment's live currentProgress (which resets to 0 on correction!) as lower bound
    useEffect(() => {
        const base = Number(currentProgress ?? 0);
        if (taskStatus === 'needs_correction' && base === 0) {
            setMinProgress(0);
            setLastProgress(null);
            setProgress('');
            return undefined;
        }

        let isMounted = true;
        const fetchLogs = async () => {
            try {
                const res = await client.get(`/student/tasks/${assignmentId}/progress-log`);
                const logs = res.data.data.items || [];
                if (isMounted && logs.length > 0) {
                    const logsWithProgress = logs.filter((l) => l.progress_percent !== null);
                    if (logsWithProgress.length > 0) {
                        const latest = logsWithProgress[0].progress_percent;
                        const effectiveMin = Math.min(latest, base);
                        setLastProgress(base);
                        setMinProgress(effectiveMin);
                        setProgress(String(base));
                    }
                }
            } catch {
                // ignore — logs may not exist yet
            }
        };
        fetchLogs();
        return () => {
            isMounted = false;
        };
    }, [assignmentId, currentProgress, taskStatus]);

    const handleFiles = (e) => {
        const fileList = Array.from(e.target.files || []);
        if (files.length + fileList.length > MAX_FILES) {
            setError(`Maximum ${MAX_FILES} files per log.`);
            return;
        }
        for (const file of fileList) {
            if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'].includes(file.type)) {
                setError(`Invalid file type: ${file.name}.`);
                return;
            }
            if (file.size > MAX_FILE_SIZE) {
                setError(`File too large: ${file.name}. Max 5 MB.`);
                return;
            }
        }
        setFiles((f) => [...f, ...fileList]);
        setError('');
    };

    const removeFile = (index) => {
        setFiles((f) => f.filter((_, i) => i !== index));
    };

    const submitLog = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');

        const hasContent = progress !== '' || caption !== '' || privateNote !== '' || files.length > 0;
        if (!hasContent) {
            setError('At least one of progress, caption, private note, or files is required.');
            setSaving(false);
            return;
        }

        // Progress boundary validation
        if (progress !== '') {
            const p = Number(progress);
            if (minProgress > 0 && p < minProgress) {
                setError(`Progress cannot be less than ${minProgress}%.`);
                setSaving(false);
                return;
            }
            if (lastProgress !== null && p === lastProgress) {
                setError(`Progress must be different from previous log (${lastProgress}%).`);
                setSaving(false);
                return;
            }
            if (minProgress === 0 && p >= 100) {
                setError('First progress log cannot be 100%.');
                setSaving(false);
                return;
            }
        }

        const formData = new FormData();
        if (progress !== '') formData.append('progress_percent', progress);
        if (caption !== '') formData.append('caption', caption);
        if (privateNote !== '') formData.append('private_note', privateNote);
        for (const file of files) {
            formData.append('files[]', file);
        }

        try {
            const res = await client.post(`/student/tasks/${assignmentId}/progress-log`, formData, {
                headers: {'Content-Type': 'multipart/form-data'},
            });
            onLogCreated(res.data.data.log);
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };
    return (
        <form onSubmit={submitLog}>
            <Alert>{error}</Alert>

            <div style={{marginBottom: 12}}>
                <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                    Progress (%) {minProgress > 0 ? `(min: ${minProgress}%)` : ''}
                </label>
                <div style={{display: 'flex', alignItems: 'center', gap: 10}}>
                    <Input
                        name="progress"
                        type="number"
                        min={minProgress}
                        max={100}
                        clearable={false}
                        value={progress}
                        onChange={(e) => setProgress(e.target.value)}
                        onBlur={() => {
                            if (progress !== '' && Number(progress) < minProgress) {
                                setProgress(String(minProgress));
                            } else if (progress !== '' && Number(progress) > 100) {
                                setProgress('100');
                            }
                        }}
                        style={{width: 82, textAlign: 'center', fontWeight: 600}}
                    />
                    <input
                        type="range"
                        min={0}
                        max={100}
                        value={Number(progress !== '' ? progress : minProgress)}
                        onChange={(e) => {
                            const val = Math.max(minProgress, Number(e.target.value));
                            setProgress(String(val));
                        }}
                        style={{
                            flex: 1,
                            accentColor: '#2563eb',
                            cursor: 'pointer',
                        }}
                    />
                </div>
                {minProgress > 0 && (
                    <p style={{fontSize: '0.8em', color: '#666', marginTop: 4}}>
                        Progress cannot be less than {minProgress}%.
                    </p>
                )}
            </div>

            <div style={{marginBottom: 12}}>
                <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                    Caption (visible to company)
                </label>
                <Textarea
                    name="caption"
                    value={caption}
                    onChange={(e) => setCaption(e.target.value)}
                    placeholder="What did you work on?..."
                    maxLength={1000}
                />
            </div>

            {isStudent && (
                <div style={{marginBottom: 12}}>
                    <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                        Private Note (student only)
                    </label>
                    <Textarea
                        name="privateNote"
                        value={privateNote}
                        onChange={(e) => setPrivateNote(e.target.value)}
                        placeholder="Notes for yourself..."
                        maxLength={2000}
                    />
                </div>
            )}

            <div style={{marginBottom: 12}}>
                <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                    Proof Files (max {MAX_FILES}, 5 MB each)
                </label>
                <input
                    type="file"
                    multiple
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    onChange={handleFiles}
                    style={{marginBottom: 8}}
                />
                <div style={{display: 'flex', flexWrap: 'wrap', gap: 8}}>
                    {files.map((f, i) => (
                        <div
                            key={i}
                            style={{
                                position: 'relative',
                                display: 'inline-block',
                                border: '1px solid #ddd',
                                borderRadius: 4,
                                padding: 4,
                            }}
                        >
                            {f.type.startsWith('image/') ? (
                                <img
                                    src={URL.createObjectURL(f)}
                                    alt={f.name}
                                    style={{width: 60, height: 60, objectFit: 'cover', borderRadius: 2}}
                                />
                            ) : (
                                <div
                                    style={{
                                        width: 60,
                                        height: 60,
                                        background: '#f0f0f0',
                                        borderRadius: 2,
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontSize: '0.7em',
                                        color: '#666',
                                    }}
                                >
                                    📄
                                </div>
                            )}
                            <button
                                type="button"
                                onClick={() => removeFile(i)}
                                style={{
                                    position: 'absolute',
                                    top: -8,
                                    right: -8,
                                    background: '#dc2626',
                                    color: '#fff',
                                    border: 'none',
                                    borderRadius: '50%',
                                    width: 20,
                                    height: 20,
                                    fontSize: '0.7em',
                                    cursor: 'pointer',
                                }}
                            >
                                ×
                            </button>
                        </div>
                    ))}
                </div>
                {files.length > 0 && (
                    <p style={{fontSize: '0.85em', color: '#666', marginTop: 4}}>
                        {files.length}/{MAX_FILES} files
                    </p>
                )}
            </div>

            <p style={{fontSize: '0.85em', color: '#666', marginTop: 16}}>
                Photos and receipts are visible to you and the hiring company only.
                Do not include other people's faces, client addresses or sensitive information.
            </p>

            <div style={{marginTop: 16, display: 'flex', gap: 8}}>
                <Button type="submit" variant="primary" disabled={saving}>
                    {saving ? 'Adding...' : 'Add Log'}
                </Button>
                <Button type="button" variant="secondary" onClick={() => setFiles([])} disabled={saving}>
                    Clear Files
                </Button>
            </div>
        </form>
    );
}