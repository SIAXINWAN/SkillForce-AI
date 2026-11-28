import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatSalaryRange } from '../../utils/salary';
import { ResumePicker } from '../../components/resume';
import { Alert, Button, Card, Input, Modal, PageHeader } from '../../components/ui';

const SCORE_COLORS = ['#2563eb', '#16a34a', '#d97706', '#7c3aed', '#dc2626', '#0891b2'];

function EngineBadge({ evaluationEngine }) {
  const isVideo = evaluationEngine === 'video_vlm';
  return (
    <span className={`badge ${isVideo ? 'badge-green' : 'badge-blue'}`} style={{ fontSize: 11 }}>
      {isVideo ? 'Video Criteria' : 'Trained Vision Model'}
    </span>
  );
}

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

  if (loading) return <div className="empty-state">Loading job details...</div>;
  if (!job) {
    return (
      <>
        <PageHeader
          title="Job Details"
          breadcrumbs={[{ label: 'Job Board', to: '/student/jobs' }, { label: 'Job Details' }]}
        />
        <Alert>{resolvedError}</Alert>
      </>
    );
  }

  const modules = job.assessment_modules || [];
  const hasAssessments = modules.length > 0;
  const employmentTypeLabel =
    job.employment_type === 'contract' && job.contract_duration
      ? `Contract (${job.contract_duration} Months)`
      : job.employment_type.replace('_', ' ');
  const totalWeight = modules.reduce((sum, m) => sum + (Number(m.weight) || 0), 0);

  return (
    <>
      <PageHeader
        title="Job Details"
        breadcrumbs={[
          { label: 'Job Board', to: '/student/jobs' },
          { label: job.title || 'Job Details' },
        ]}
      />

      <Alert>{resolvedError}</Alert>
      {!submittedApp && notice && <Alert type="success">{notice}</Alert>}

      {/* Post-application banner */}
      {submittedApp && (
        <Card
          style={{
            marginBottom: 'var(--space-4)',
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            borderRadius: 8,
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h3 style={{ margin: 0, color: '#166534', fontSize: 15.5, fontWeight: 700 }}>
                Application Submitted Successfully
              </h3>
              <p style={{ margin: '4px 0 0', color: '#15803d', fontSize: 13.5 }}>
                {hasAssessments
                  ? 'This role includes SkillCam practical assessments. Complete them now to generate your score.'
                  : 'Your application is now under review with the employer.'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {hasAssessments && (
                <Button variant="primary" onClick={() => navigate(`/student/applications/${submittedApp.id}/assessment`)}>
                  Start Practical Assessment
                </Button>
              )}
              <Button onClick={() => navigate(`/student/applications/${submittedApp.id}`)}>
                View Application
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Clean 2-Column Layout: Left Main Reading Flow + Right Action & Assessments Sidebar */}
      <div className="job-detail-layout">
        {/* Left: Unified Job Overview + Description + Requirements */}
        <Card style={{ padding: '24px 28px', borderRadius: 8 }}>
          {/* Header Section */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 12 }}>
            <span className="badge badge-blue" style={{ textTransform: 'capitalize' }}>
              {employmentTypeLabel}
            </span>
            <span className="badge badge-green">
              {job.has_applied ? 'Applied' : 'Open'}
            </span>
            {job.closing_date && (
              <span style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginLeft: 'auto' }}>
                Closes {job.closing_date}
              </span>
            )}
          </div>

          <h2 style={{ margin: '0 0 6px', fontSize: 24, fontWeight: 700, color: 'var(--color-text)', lineHeight: 1.25 }}>
            {job.title}
          </h2>
          <div style={{ fontSize: 15, fontWeight: 500, color: '#4b5563', marginBottom: 18 }}>
            {job.company?.name || '-'}
          </div>

          {/* Inline Key Facts Bar */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '10px 24px',
              padding: '14px 16px',
              background: '#f9fafb',
              border: '1px solid var(--color-border)',
              borderRadius: 8,
              marginBottom: 24,
            }}
          >
            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Salary
              </div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#15803d', marginTop: 2 }}>
                {formatSalaryRange(job.salary_min, job.salary_max)}
              </div>
            </div>

            <div style={{ width: 1, background: 'var(--color-border)' }} />

            <div>
              <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Location
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)', marginTop: 2 }}>
                {job.location || 'Remote / Flexible'}
              </div>
            </div>

            {job.contract_duration && (
              <>
                <div style={{ width: 1, background: 'var(--color-border)' }} />
                <div>
                  <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Duration
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)', marginTop: 2 }}>
                    {job.contract_duration} month{job.contract_duration > 1 ? 's' : ''}
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Description */}
          <div style={{ marginBottom: 24 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
              Job Description
            </h3>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75, color: '#374151', whiteSpace: 'pre-line' }}>
              {job.description}
            </p>
          </div>

          {/* Requirements */}
          <div style={{ paddingTop: 20, borderTop: '1px solid var(--color-border)' }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
              Requirements
            </h3>
            {job.requirements ? (
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75, color: '#374151', whiteSpace: 'pre-line' }}>
                {job.requirements}
              </p>
            ) : (
              <p style={{ margin: 0, fontSize: 13.5, color: 'var(--color-text-muted)', fontStyle: 'italic' }}>
                No specific requirements listed.
              </p>
            )}
          </div>
        </Card>

        {/* Right Sticky Sidebar: Apply CTA + SkillCam Assessments */}
        <div className="job-detail-sidebar">
          {/* Action Card */}
          <Card style={{ padding: '18px 20px', borderRadius: 8 }}>
            <Button
              variant="primary"
              disabled={job.has_applied}
              onClick={() => setOpen(true)}
              style={{ width: '100%', height: 40, fontSize: 14.5, fontWeight: 600 }}
            >
              {job.has_applied ? 'Already Applied' : 'Apply for This Position'}
            </Button>
            <div style={{ marginTop: 10, fontSize: 12.5, color: 'var(--color-text-muted)', textAlign: 'center' }}>
              {job.has_applied
                ? 'You have already submitted an application for this role.'
                : hasAssessments
                  ? `Includes ${modules.length} SkillCam practical assessment${modules.length > 1 ? 's' : ''} after applying.`
                  : 'Submit your cover note and resume directly to the employer.'}
            </div>
          </Card>

          {/* SkillCam Assessments Card */}
          <Card style={{ padding: '18px 20px', borderRadius: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
                SkillCam Assessments
              </h3>
              {hasAssessments && (
                <span className="badge badge-blue">
                  {modules.length} module{modules.length > 1 ? 's' : ''}
                </span>
              )}
            </div>

            {!hasAssessments ? (
              <div
                className="empty-state"
                style={{ padding: '20px 12px', background: '#f9fafb', borderRadius: 6, border: '1px dashed var(--color-border)' }}
              >
                No practical camera assessments required.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Score Composition Bar */}
                <div
                  style={{
                    background: '#f9fafb',
                    borderRadius: 6,
                    padding: '10px 12px',
                    border: '1px solid var(--color-border)',
                  }}
                >
                  <div style={{ fontSize: 12, color: '#374151', fontWeight: 600, marginBottom: 6 }}>
                    Score Weight Distribution
                  </div>
                  <div style={{ display: 'flex', gap: 2, height: 6, borderRadius: 999, overflow: 'hidden', background: '#e5e7eb' }}>
                    {modules.map((m, i) => {
                      const pct = totalWeight > 0 ? (Number(m.weight) / totalWeight) * 100 : 0;
                      return (
                        <div
                          key={m.id}
                          style={{
                            width: `${pct}%`,
                            background: SCORE_COLORS[i % SCORE_COLORS.length],
                          }}
                        />
                      );
                    })}
                  </div>
                  <div style={{ marginTop: 8, display: 'flex', flexWrap: 'wrap', gap: '4px 10px' }}>
                    {modules.map((m, i) => {
                      const pct = totalWeight > 0 ? Math.round((Number(m.weight) / totalWeight) * 100) : 0;
                      return (
                        <span key={m.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: '#4b5563' }}>
                          <span
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: 2,
                              background: SCORE_COLORS[i % SCORE_COLORS.length],
                              flexShrink: 0,
                            }}
                          />
                          {m.name} ({pct}%)
                        </span>
                      );
                    })}
                  </div>
                </div>

                {/* Module Items */}
                {modules.map((m) => {
                  const sharePct = totalWeight > 0 ? Math.round((Number(m.weight) / totalWeight) * 100) : 0;
                  return (
                    <div
                      key={m.id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 6,
                        background: '#ffffff',
                        border: '1px solid var(--color-border)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div style={{ fontWeight: 600, fontSize: 13.5, color: 'var(--color-text)' }}>
                          {m.name}
                        </div>
                        <span className={`badge ${m.is_required ? 'badge-blue' : 'badge-gray'}`} style={{ whiteSpace: 'nowrap' }}>
                          {m.is_required ? 'Required' : 'Optional'}
                        </span>
                      </div>
                      {m.description && (
                        <div style={{ fontSize: 12.5, color: 'var(--color-text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                          {m.description}
                        </div>
                      )}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
                        <EngineBadge evaluationEngine={m.evaluation_engine} />
                        <span style={{ fontSize: 11.5, color: 'var(--color-text-muted)' }}>
                          Weight {m.weight} ({sharePct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Apply Modal */}
      {open && (
        <Modal title="Apply for this job" confirmText="Submit Application" busy={saving} onClose={() => setOpen(false)} onConfirm={apply}>
          <p style={{ fontSize: 14, color: 'var(--color-text-muted)', margin: '0 0 12px' }}>
            Applying for <strong>{job.title}</strong> at <strong>{job.company?.name}</strong>.
          </p>
          {hasAssessments && (
            <div style={{ padding: '10px 12px', background: '#eff6ff', borderRadius: 6, border: '1px solid #bfdbfe', marginBottom: 14, fontSize: 13, color: '#1e40af' }}>
              <strong>Note:</strong> This position includes {modules.length} practical assessment(s). You will be guided to complete the camera assessment right after submitting.
            </div>
          )}
          <Input label="Cover note (optional)" value={coverNote} onChange={(e) => setCoverNote(e.target.value)} />
          <div style={{ marginTop: 14 }}>
            <ResumePicker onChange={setResumeFile} />
          </div>
        </Modal>
      )}

      {/* Post-Apply Modal */}
      {submittedApp && (
        <Modal
          title="Application Submitted"
          confirmText={hasAssessments ? 'Start Assessment Now' : 'View My Application'}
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
            <div style={{ padding: '12px 14px', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 6 }}>
              <strong style={{ color: '#166534', fontSize: 14.5 }}>
                Application sent to {job.company?.name || 'employer'}
              </strong>
              <div style={{ fontSize: 13, color: '#15803d', marginTop: 2 }}>
                Role: <strong>{job.title}</strong>
              </div>
            </div>

            {hasAssessments ? (
              <div style={{ padding: 14, background: '#eff6ff', border: '1px solid #93c5fd', borderRadius: 6 }}>
                <strong style={{ color: '#1e3a8a', fontSize: 14, display: 'block', marginBottom: 6 }}>
                  Next Step: Complete SkillCam Assessment
                </strong>
                <p style={{ margin: '0 0 10px', fontSize: 13, color: '#1e40af', lineHeight: 1.5 }}>
                  This role requires <strong>{modules.length} visual skill demonstration(s)</strong>.
                  Completing your assessment lets the employer see your verified performance score.
                </p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {modules.map((m) => (
                    <span key={m.id} className="badge badge-blue">
                      {m.name}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p style={{ fontSize: 14, color: '#475569', margin: 0 }}>
                No practical assessments required for this job. Track your application status in &ldquo;My Applications&rdquo;.
              </p>
            )}

            <div style={{ fontSize: 13, color: 'var(--color-text-muted)' }}>
              You can also{' '}
              <button
                type="button"
                onClick={() => navigate(`/student/applications/${submittedApp.id}`)}
                style={{
                  background: 'none',
                  border: 0,
                  padding: 0,
                  color: 'var(--color-primary)',
                  textDecoration: 'underline',
                  cursor: 'pointer',
                  fontWeight: 600,
                }}
              >
                View Application Details
              </button>{' '}
              or take the assessment later from your application list.
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
