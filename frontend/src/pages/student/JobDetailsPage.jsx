import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Button, Card, Input, Modal, PageHeader, Table } from '../../components/ui';

export default function JobDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [coverNote, setCoverNote] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { data: job, isLoading: loading, error: queryError } = useQuery({
    queryKey: ['student-job', id],
    queryFn: async () => (await client.get(`/student/jobs/${id}`)).data.data,
  });
  const applyMutation = useMutation({
    mutationFn: async () => (await client.post(`/student/jobs/${id}/apply`, { cover_note: coverNote || null })).data,
    onSuccess: (response) => {
      queryClient.setQueryData(['student-job', id], (current) => ({ ...current, has_applied: true }));
      queryClient.invalidateQueries({ queryKey: ['/student/jobs'] });
      setOpen(false);
      setNotice(response.message || 'Application submitted successfully.');
    },
    onError: (err) => setError(parseApiError(err).message),
  });

  const apply = () => applyMutation.mutate();
  const saving = applyMutation.isPending;
  const resolvedError = queryError ? parseApiError(queryError).message : error;

  if (loading) return <div className="empty-state">Loading...</div>;
  if (!job) return <><PageHeader title="Job Details" /><Alert>{resolvedError}</Alert></>;

  return (
    <>
      <PageHeader title={job.title} action={<Button onClick={() => navigate('/student/jobs')}>Back</Button>} />
      <Alert type="success">{notice}</Alert>
      <Alert>{resolvedError}</Alert>
      <Card>
        <p><strong>Company:</strong> {job.company?.name || '-'}</p>
        <p><strong>Location:</strong> {job.location || '-'}</p>
        <p><strong>Employment type:</strong> {job.employment_type.replace('_', ' ')}</p>
        <h2>Description</h2><p>{job.description}</p>
        <h2>Requirements</h2><p>{job.requirements || 'No requirements provided.'}</p>
        <h2>Assessment modules</h2>
        <Table
          columns={[
            { key: 'name', header: 'Module' },
            { key: 'weight', header: 'Weight' },
            { key: 'is_required', header: 'Required', render: (row) => row.is_required ? 'Yes' : 'No' },
          ]}
          rows={job.assessment_modules || []}
          emptyText="No assessment modules required"
        />
        <div className="form-actions">
          <Button variant="primary" disabled={job.has_applied} onClick={() => setOpen(true)}>
            {job.has_applied ? 'Applied' : 'Apply'}
          </Button>
        </div>
      </Card>
      {open && (
        <Modal title="Apply for this job" confirmText="Submit application" busy={saving} onClose={() => setOpen(false)} onConfirm={apply}>
          <Input label="Cover note (optional)" value={coverNote} onChange={(event) => setCoverNote(event.target.value)} />
        </Modal>
      )}
    </>
  );
}
