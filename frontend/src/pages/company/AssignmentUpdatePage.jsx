import {useState} from 'react';
import {useNavigate, useParams} from 'react-router-dom';
import {useQuery} from '@tanstack/react-query';
import client from '../../api/client';
import {parseApiError} from '../../utils/apiError';
import {
    Alert, Button, Card, DetailPageShell, Input, PageHeader, Textarea,
} from '../../components/ui';

export default function AssignmentUpdatePage() {
    const {id} = useParams();
    const navigate = useNavigate();
    const {data: assignment, isLoading, isError, error: queryError, refetch} = useQuery({
        queryKey: ['company-assignment-detail', id],
        queryFn: async () => (await client.get(`/company/assignments/${id}`)).data.data,
    });
    const [editedForm, setEditedForm] = useState(null);
    const form = editedForm || {
        title: assignment?.title ?? '',
        details: assignment?.details ?? '',
        dispatch_date: assignment?.dispatch_date ?? '',
        dispatch_notes: assignment?.dispatch_notes ?? '',
    };
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');

    const onChange = (e) => {
        setEditedForm({...form, [e.target.name]: e.target.value});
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

    if (isLoading || isError || !assignment) return <DetailPageShell isLoading={isLoading} isError={isError || (!isLoading && !assignment)} error={isError ? parseApiError(queryError).message : 'Assignment not found.'} onRetry={refetch} />;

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
