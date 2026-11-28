import {useCallback, useEffect, useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Button, Card, Input, PageHeader, Textarea,
} from '../../components/ui';

export default function AssignmentUpdatePage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const [assignment, setAssignment] = useState(null);
    const [form, setForm] = useState({
        title: '',
        details: '',
        dispatch_date: '',
        dispatch_notes: '',
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const load = useCallback(async () => {
        try {
            const res = await client.get(`/company/assignments/${id}`);
            const a = res.data.data;
            setAssignment(a);
            setForm({
                title: a.title ?? '',
                details: a.details ?? '',
                dispatch_date: a.dispatch_date ?? '',
                dispatch_notes: a.dispatch_notes ?? '',
            });
            setError('');
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setLoading(false);
        }
    }, [id]);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        load();
    }, [load]);

    const onChange = (e) => {
        setForm({...form, [e.target.name]: e.target.value});
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setError('');
        setNotice('');
        try {
            const payload = {
                title: form.title,
                details: form.details,
                dispatch_date: form.dispatch_date || null,
                dispatch_notes: form.dispatch_notes || null,
            };
            await client.put(`/company/assignments/${id}`, payload);
            setNotice('Assignment updated.');
            navigate(`/company/assignments/${id}`);
        } catch (err) {
            setError(parseApiError(err).message);
        } finally {
            setSaving(false);
        }
    };

    if (loading) return <div style={{padding: 20}}>Loading assignment...</div>;
    if (error) return <div style={{padding: 20, color: '#dc2626'}}>Error: {error}</div>;
    if (!assignment) return <div style={{padding: 20}}>Assignment not found.</div>;

    return (
        <div style={{padding: 20, maxWidth: 600, margin: '0 auto'}}>
            <PageHeader
                title={`Edit Assignment - ${assignment.id}: ${assignment.title}`}
                breadcrumbs={[
                    { label: assignment.title || `Assignment #${assignment.id}`, to: `/company/assignments/${id}` },
                    { label: 'Edit Assignment' },
                ]}
            />
            <Alert type="success">{notice}</Alert>
            <Alert>{error}</Alert>

            <Card title="Edit Assignment">
                <form onSubmit={handleSubmit}>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Worker <span style={{color: '#666'}}>(read-only)</span>
                        </label>
                        <p style={{margin: 0, padding: 6, background: '#f5f5f5', borderRadius: 4, fontSize: '0.9em'}}>
                            {assignment.worker?.student_name ?? '-'}
                        </p>
                    </div>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Title <span style={{color: '#dc2626'}}>*</span>
                        </label>
                        <Input
                            name="title"
                            value={form.title}
                            onChange={onChange}
                            required
                        />
                    </div>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Details
                        </label>
                        <Textarea
                            name="details"
                            value={form.details}
                            onChange={onChange}
                            placeholder="Describe the assignment details..."
                        />
                    </div>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Dispatch Date
                        </label>
                        <Input
                            name="dispatch_date"
                            type="date"
                            value={form.dispatch_date}
                            onChange={onChange}
                        />
                    </div>
                    <div style={{marginBottom: 12}}>
                        <label style={{display: 'block', marginBottom: 6, fontWeight: 600}}>
                            Dispatch Notes
                        </label>
                        <Textarea
                            name="dispatch_notes"
                            value={form.dispatch_notes}
                            onChange={onChange}
                            placeholder="Dispatch notes for the worker..."
                        />
                    </div>
                    <div style={{marginTop: 20, display: 'flex', gap: 8}}>
                        <Button type="submit" variant="primary" disabled={saving}>
                            {saving ? 'Saving...' : 'Update Assignment'}
                        </Button>
                        <Button variant="secondary" onClick={() => navigate(`/company/assignments/${id}`)}>
                            Cancel
                        </Button>
                    </div>
                </form>
            </Card>
        </div>
    );
}
