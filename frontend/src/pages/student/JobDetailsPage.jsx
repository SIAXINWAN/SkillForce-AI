import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatSalaryRange } from '../../utils/salary';
import { ResumePicker } from '../../components/resume';
import { Alert, Button, Card, Input, Modal, PageHeader, Table } from '../../components/ui';

export default function JobDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [coverNote, setCoverNote] = useState('');
  const [resumeFile, setResumeFile] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [submittedApp, setSubmittedApp] = useState(null);
  const queryClient = useQueryClient();

  const { data: job, isLoading: loading, error: queryError } = useQuery({
    queryKey: ['student-job', id],
    queryFn: async () => (await client.get(`/student/jobs/${id}`)).data.data,
  });

  const applyMutation = useMutation({
    mutationFn: async () => {
      if (resumeFile) {
        const formData = new FormData();
        if (coverNote) formData.append('cover_note', coverNote);
        formData.append('resume', resumeFile);
        return (await client.post(`/student/jobs/${id}/apply`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })).data;
      }
      return (await client.post(`/student/jobs/${id}/apply`, { cover_note: coverNote || null })).data;
    },
    onSuccess: (response) => {
      queryClient.setQueryData(['student-job', id], (current) => ({ ...current, has_applied: true }));
      queryClient.invalidateQueries({ queryKey: ['/student/jobs'] });
      setOpen(false);
      setResumeFile(null);
      setSubmittedApp(response.data);
      setNotice(response.message || 'Application submitted successfully.');
    },
    onError: (err) => setError(parseApiError(err).message),
  });

  const apply = () => applyMutation.mutate();
  const saving = applyMutation.isPending;
  const resolvedError = queryError ? parseApiError(queryError).message : error;

  if (loading) return <div className="empty-state">Loading...</div>;
  if (!job) return <><PageHeader title="Job Details" /><Alert>{resolvedError}</Alert></>;

  const hasAssessments = (job.assessment_modules || []).length > 0;
  const employmentTypeLabel = job.employment_type === 'contract' && job.contract_duration
    ? `Contract (${job.contract_duration} months)`
    : job.employment_type.replace('_', ' ');

  return (
    <>
      <PageHeader title={job.title} action={<Button onClick={() => navigate('/student/jobs')}>Back</Button>} />

      {/* Prominent Banner when Applied */}
      {submittedApp && (
        <Card style={{
          marginBottom: 'var(--space-4)',
          background: 'linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)',
          border: '1.5px solid #3b82f6',
          boxShadow: '0 4px 12px rgba(59, 130, 246, 0.1)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, color: '#1e3a8a', fontSize: '18px', fontWeight: 700 }}>
                🎉 Application Submitted Successfully!
              </h3>
              <p style={{ margin: '4px 0 0', color: '#1e40af', fontSize: '14px' }}>
                {hasAssessments
                  ? 'This job requires practical visual assessments. Complete them now to generate your SkillCam score!'
                  : 'Your application is now under review with the employer.'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {hasAssessments && (
                <Button variant="primary" onClick={() => navigate(`/student/applications/${submittedApp.id}/assessment`)}>
                  ▶ Start Practical Assessment Now
                </Button>
              )}
              <Button onClick={() => navigate(`/student/applications/${submittedApp.id}`)}>
                View Application Details
              </Button>
            </div>
          </div>
        </Card>
      )}

      {!submittedApp && notice && <Alert type="success">{notice}</Alert>}
      <Alert>{resolvedError}</Alert>

      <Card>
        <p><strong>Company:</strong> {job.company?.name || '-'}</p>
        <p><strong>Location:</strong> {job.location || '-'}</p>
        <p><strong>Employment type:</strong> <span style={{ textTransform: 'capitalize' }}>{employmentTypeLabel}</span></p>
        <p><strong>Salary:</strong> <span style={{ color: '#047857', fontWeight: 600 }}>{formatSalaryRange(job.salary_min, job.salary_max)}</span></p>
        {job.employment_type === 'contract' && job.contract_duration && (
          <p><strong>Contract duration:</strong> {job.contract_duration} months</p>
        )}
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

      {/* Apply Modal */}
      {open && (
        <Modal title="Apply for this job" confirmText="Submit application" busy={saving} onClose={() => setOpen(false)} onConfirm={apply}>
          <p style={{ fontSize: '14px', color: '#64748b', margin: '0 0 12px 0' }}>
            Applying for <strong>{job.title}</strong> at <strong>{job.company?.name}</strong>.
          </p>
          {hasAssessments && (
            <div style={{ padding: '10px 12px', background: '#eff6ff', borderRadius: '6px', border: '1px solid #bfdbfe', marginBottom: '14px', fontSize: '13px', color: '#1e40af' }}>
              💡 <strong>Note:</strong> This position includes {job.assessment_modules.length} practical assessment(s). You will be guided to complete the camera assessment right after submitting.
            </div>
          )}
          <Input label="Cover note (optional)" value={coverNote} onChange={(event) => setCoverNote(event.target.value)} />
          <div style={{ marginTop: '14px' }}>
            <ResumePicker onChange={setResumeFile} />
          </div>
        </Modal>
      )}

      {/* Post-Application Workflow Guidance Modal */}
      {submittedApp && (
        <Modal
          title="Application Submitted! What's Next?"
          confirmText={hasAssessments ? "▶ Start Assessment Now" : "View My Application"}
          cancelText="Back to Job Board"
          onClose={() => setSubmittedApp(null)}
          onConfirm={() => {
            if (hasAssessments) {
              navigate(`/student/applications/${submittedApp.id}/assessment`);
            } else {
              navigate(`/student/applications/${submittedApp.id}`);
            }
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '8px' }}>
              <span style={{ fontSize: '28px' }}>🎉</span>
              <div>
                <strong style={{ color: '#166534', fontSize: '15px' }}>Application sent to {job.company?.name || 'employer'}</strong>
                <div style={{ fontSize: '13px', color: '#15803d', marginTop: 2 }}>
                  Role: <strong>{job.title}</strong>
                </div>
              </div>
            </div>

            {hasAssessments ? (
              <div style={{ padding: '14px', background: '#eff6ff', border: '1.5px solid #93c5fd', borderRadius: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: '18px' }}>📹</span>
                  <strong style={{ color: '#1e3a8a', fontSize: '14.5px' }}>
                    Crucial Next Step: Complete SkillCam Assessment
                  </strong>
                </div>
                <p style={{ margin: '0 0 10px', fontSize: '13px', color: '#1e40af', lineHeight: 1.5 }}>
                  This role requires <strong>{job.assessment_modules.length} visual skill demonstration(s)</strong>.
                  Completing your assessment now allows the employer to immediately see your verified performance score and visual proof!
                </p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {job.assessment_modules.map((m) => (
                    <span key={m.id} style={{ fontSize: '11.5px', background: '#dbeafe', color: '#1e40af', padding: '3px 8px', borderRadius: '4px', fontWeight: 600 }}>
                      ✓ {m.name}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p style={{ fontSize: '14px', color: '#475569', margin: 0 }}>
                No practical assessments required for this job. You can track your application status anytime in &ldquo;My Applications&rdquo;.
              </p>
            )}

            <div style={{ fontSize: '13px', color: '#64748b' }}>
              You can also proceed to <button
                type="button"
                onClick={() => navigate(`/student/applications/${submittedApp.id}`)}
                style={{ background: 'none', border: 0, padding: 0, color: '#2563eb', textDecoration: 'underline', cursor: 'pointer', fontWeight: 600 }}
              >
                View Application Details
              </button> or take the assessment later from your application list.
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
