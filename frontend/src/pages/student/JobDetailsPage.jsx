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

  const totalWeight = (job.assessment_modules || []).reduce((sum, m) => sum + (Number(m.weight) || 0), 0);

  return (
    <>
      <PageHeader title="Job Details" action={<Button variant="secondary" onClick={() => navigate('/student/jobs')}>← Back to Job Board</Button>} />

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

      {/* Hero Summary Card */}
      <Card style={{ marginBottom: 18 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
          <div style={{ flex: '1 1 320px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 8 }}>
              <span className="badge badge-blue" style={{ textTransform: 'capitalize' }}>
                {employmentTypeLabel}
              </span>
              {job.has_applied ? (
                <span className="badge badge-green">Applied ✓</span>
              ) : (
                <span className="badge badge-green">Open for Applications</span>
              )}
              {job.closing_date && (
                <span style={{ fontSize: '12px', color: '#64748b' }}>
                  Closes {job.closing_date}
                </span>
              )}
            </div>

            <h1 style={{ margin: '0 0 6px', fontSize: '24px', fontWeight: 800, color: '#0f172a', lineHeight: 1.25 }}>
              {job.title}
            </h1>
            <div style={{ fontSize: '15px', fontWeight: 600, color: '#334155', marginBottom: 14 }}>
              {job.company?.name || '-'}
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
              <div style={{ padding: '8px 12px', borderRadius: 8, background: '#ecfdf5', border: '1px solid #a7f3d0', fontSize: '13.5px', fontWeight: 700, color: '#065f46' }}>
                {formatSalaryRange(job.salary_min, job.salary_max)}
              </div>
              <div style={{ padding: '8px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '13px', color: '#334155' }}>
                📍 {job.location || 'Remote / Flexible'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8 }}>
            <Button
              variant="primary"
              disabled={job.has_applied}
              onClick={() => setOpen(true)}
              style={{ minWidth: 150, height: 42, fontSize: '14.5px', fontWeight: 700 }}
            >
              {job.has_applied ? 'Already Applied ✓' : 'Apply Now →'}
            </Button>
            {hasAssessments && !job.has_applied && (
              <span style={{ fontSize: '11.5px', color: '#64748b' }}>
                Includes {job.assessment_modules.length} SkillCam assessment{job.assessment_modules.length > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
      </Card>

      {/* Main Content + Assessments Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 18, alignItems: 'start' }}>
        <Card>
          <div style={{ marginBottom: 20 }}>
            <h2 style={{ margin: '0 0 8px', fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>Job Description</h2>
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.65, color: '#334155', whiteSpace: 'pre-line' }}>
              {job.description}
            </p>
          </div>

          <div style={{ paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
            <h2 style={{ margin: '0 0 8px', fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>Requirements</h2>
            <p style={{ margin: 0, fontSize: '14px', lineHeight: 1.65, color: '#334155', whiteSpace: 'pre-line' }}>
              {job.requirements || 'No specific requirements listed.'}
            </p>
          </div>
        </Card>

        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h2 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
              SkillCam Practical Assessments
            </h2>
            {hasAssessments && (
              <span className="badge badge-blue">{job.assessment_modules.length} Modules</span>
            )}
          </div>

          {!hasAssessments ? (
            <div className="empty-state" style={{ padding: '20px 12px' }}>
              No practical camera assessments required for this role.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {job.assessment_modules.map((m) => {
                const sharePct = totalWeight > 0 ? Math.round((Number(m.weight) / totalWeight) * 100) : 0;
                return (
                  <div
                    key={m.id}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 10,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 700, fontSize: '14px', color: '#0f172a' }}>{m.name}</div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: 2 }}>
                        Weight: {m.weight} ({sharePct}% of match score)
                      </div>
                    </div>
                    <span className={`badge ${m.is_required ? 'badge-blue' : 'badge-gray'}`} style={{ whiteSpace: 'nowrap' }}>
                      {m.is_required ? 'Required' : 'Optional'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>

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
