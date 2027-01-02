import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatSalaryRange } from '../../utils/salary';
import { formatDate } from '../../utils/format';
import { ResumePicker } from '../../components/resume';
import { Alert, Button, Card, DetailPageShell, Modal, PageHeader, Textarea } from '../../components/ui';
import { studentJobQuery } from '../../queries/navigationQueries';

const SCORE_COLORS = ['#2563eb', '#16a34a', '#d97706', '#7c3aed', '#dc2626', '#0891b2'];

function formatClosingMeta(closingDate) {
  if (!closingDate) return { value: 'Open until filled', sub: null };
  const target = new Date(`${closingDate}T23:59:59`);
  const now = new Date();
  const diffDays = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
  if (Number.isNaN(diffDays)) return { value: formatDate(closingDate), sub: null };
  if (diffDays < 0) return { value: formatDate(closingDate), sub: 'Closed' };
  if (diffDays === 0) return { value: formatDate(closingDate), sub: 'Closes today' };
  return { value: formatDate(closingDate), sub: `${diffDays} day${diffDays === 1 ? '' : 's'} left` };
}

function MetaTile({ icon, iconBg, iconColor, label, value, sub, valueColor }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '12px 14px',
        borderRadius: 8,
        background: '#f8fafc',
        minWidth: 0,
      }}
    >
      <div
        style={{
          width: 36,
          height: 36,
          borderRadius: 8,
          background: iconBg || '#eff6ff',
          color: iconColor || '#2563eb',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        {icon}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--color-text-muted)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
          {label}
        </div>
        <div
          style={{
            fontSize: 13.5,
            fontWeight: 600,
            color: valueColor || 'var(--color-text)',
            marginTop: 1,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
          title={value}
        >
          {value}
        </div>
        {sub && (
          <div style={{ fontSize: 11.5, color: 'var(--color-text-muted)', marginTop: 1 }}>
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}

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
  const [showCoverNoteGuide, setShowCoverNoteGuide] = useState(false);
  const [resumeFile, setResumeFile] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [open, setOpen] = useState(false);
  const [submittedApp, setSubmittedApp] = useState(null);
  const queryClient = useQueryClient();

  const { data: job, isLoading: loading, error: queryError, refetch } = useQuery({
    ...studentJobQuery(id),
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
      queryClient.setQueryData(['student-job', id], (current) => ({
        ...current,
        has_applied: true,
        my_application_id: response.data?.id ?? current?.my_application_id,
        my_application_status: response.data?.status ?? 'pending',
      }));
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

  if (loading || queryError || !job) return <DetailPageShell isLoading={loading} isError={Boolean(queryError) || (!loading && !job)} error={resolvedError || 'Job not found.'} onRetry={refetch} />;

  const modules = job.assessment_modules || [];
  const hasAssessments = modules.length > 0;
  const employmentTypeLabel =
    job.employment_type === 'contract' && job.contract_duration
      ? `Contract (${job.contract_duration} Months)`
      : job.employment_type.replace('_', ' ');
  const totalWeight = modules.reduce((sum, m) => sum + (Number(m.weight) || 0), 0);
  const closingMeta = formatClosingMeta(job.closing_date);
  const appStatus = job.my_application_status;
  const isRejected = appStatus === 'rejected';
  const isHired = appStatus === 'hired';
  const canReapplyAfterWithdrawal = appStatus === 'withdrawn';
  const statusBadge = canReapplyAfterWithdrawal
    ? { cls: 'badge-gray', label: 'Withdrawn' }
    : isHired
    ? { cls: 'badge-green', label: 'Hired' }
    : appStatus === 'interviewing'
      ? { cls: 'badge-purple', label: 'Interviewing' }
      : appStatus === 'shortlisted'
        ? { cls: 'badge-blue', label: 'Shortlisted' }
        : isRejected
          ? { cls: 'badge-red', label: 'Not Selected' }
          : job.has_applied
            ? { cls: 'badge-green', label: 'Applied' }
            : { cls: 'badge-green', label: 'Open' };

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

      {/* Hired congratulation notice */}
      {isHired && (
        <div
          style={{
            marginBottom: 'var(--space-4)',
            padding: '12px 16px',
            borderRadius: 8,
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 13.5, color: '#166534', lineHeight: 1.5 }}>
            <strong>Congratulations! You&apos;re Hired</strong> — You have been selected for this position.
          </div>
          {job.my_application_id && (
            <Button variant="secondary" size="sm" onClick={() => navigate(`/student/applications/${job.my_application_id}`)}>
              View Application
            </Button>
          )}
        </div>
      )}

      {/* Rejected application notice */}
      {isRejected && (
        <div
          style={{
            marginBottom: 'var(--space-4)',
            padding: '12px 16px',
            borderRadius: 8,
            background: '#fef2f2',
            border: '1px solid #fecaca',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ fontSize: 13.5, color: '#991b1b', lineHeight: 1.5 }}>
            <strong>Application Not Selected</strong> — You were not selected for this position. Explore other open roles on the Job Board.
          </div>
          <Button variant="secondary" size="sm" onClick={() => navigate('/student/jobs')}>
            Browse Job Board
          </Button>
        </div>
      )}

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

      {/* Aligned 2-Column Layout */}
      <div className="job-detail-layout">
        {/* Left: Unified Job Overview + 4-Grid Metadata + Description + Requirements */}
        <Card style={{ padding: '24px', borderRadius: 8 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 14, marginBottom: 18 }}>
            <div style={{ flex: '1 1 220px', minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
                <span className="badge badge-blue" style={{ textTransform: 'capitalize' }}>
                  {employmentTypeLabel}
                </span>
                <span className={`badge ${statusBadge.cls}`}>{statusBadge.label}</span>
              </div>

              <h2 style={{ margin: '0 0 4px', fontSize: 23, fontWeight: 700, color: 'var(--color-text)', lineHeight: 1.25 }}>
                {job.title}
              </h2>
              <div style={{ fontSize: 14.5, fontWeight: 500, color: '#4b5563' }}>
                {job.company?.name || '-'}
              </div>
            </div>

            {isRejected ? (
              <Button
                variant="secondary"
                disabled
                style={{
                  width: 'auto',
                  height: 38,
                  padding: '0 20px',
                  fontSize: 13.5,
                  fontWeight: 600,
                  flexShrink: 0,
                  background: '#fef2f2',
                  borderColor: '#fecaca',
                  color: '#991b1b',
                  opacity: 1,
                }}
              >
                Not Selected
              </Button>
            ) : isHired ? (
              <Button
                variant="secondary"
                disabled
                style={{
                  width: 'auto',
                  height: 38,
                  padding: '0 20px',
                  fontSize: 13.5,
                  fontWeight: 600,
                  flexShrink: 0,
                  background: '#dcfce7',
                  borderColor: '#86efac',
                  color: '#15803d',
                  opacity: 1,
                }}
              >
                Hired ✓
              </Button>
            ) : (
              <Button
                variant="primary"
                disabled={job.has_applied && !canReapplyAfterWithdrawal}
                onClick={() => setOpen(true)}
                style={{
                  width: 'auto',
                  height: 38,
                  padding: '0 22px',
                  fontSize: 14,
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                {canReapplyAfterWithdrawal ? 'Apply Again' : job.has_applied ? 'Already Applied' : 'Apply Now'}
              </Button>
            )}
          </div>

          {/* 4-Grid Metadata Tiles (borderless slate-50 blocks with tinted icon badges) */}
          <div className="job-meta-grid">
            <MetaTile
              label="Salary"
              value={formatSalaryRange(job.salary_min, job.salary_max)}
              valueColor="#15803d"
              iconBg="#dcfce7"
              iconColor="#15803d"
              icon={
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="6" width="20" height="12" rx="2" />
                  <circle cx="12" cy="12" r="2" />
                  <path d="M6 12h.01M18 12h.01" />
                </svg>
              }
            />
            <MetaTile
              label="Location"
              value={job.location || 'Remote / Flexible'}
              iconBg="#eff6ff"
              iconColor="#2563eb"
              icon={
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              }
            />
            <MetaTile
              label={job.contract_duration ? 'Duration' : 'Employment Type'}
              value={job.contract_duration ? `${job.contract_duration} month${job.contract_duration > 1 ? 's' : ''}` : employmentTypeLabel}
              iconBg="#f3e8ff"
              iconColor="#7c3aed"
              icon={
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
              }
            />
            <MetaTile
              label="Closing Date"
              value={closingMeta.value}
              sub={closingMeta.sub}
              iconBg="#fef3c7"
              iconColor="#b45309"
              icon={
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              }
            />
          </div>

          {/* Description */}
          <div style={{ marginBottom: 22 }}>
            <h3 style={{ margin: '0 0 8px', fontSize: 15, fontWeight: 700, color: 'var(--color-text)' }}>
              Job Description
            </h3>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75, color: '#374151', whiteSpace: 'pre-line' }}>
              {job.description}
            </p>
          </div>

          {/* Requirements */}
          <div style={{ paddingTop: 18, borderTop: '1px solid var(--color-border)' }}>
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

        {/* Right Sticky Sidebar: SkillCam Assessments */}
        <div className="job-detail-sidebar">
          {/* SkillCam Assessments Card (borderless slate-50 inner blocks to reduce visual clutter) */}
          <Card style={{ padding: '18px 20px', borderRadius: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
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
                style={{ padding: '20px 12px', background: '#f8fafc', borderRadius: 8 }}
              >
                No practical camera assessments required.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {/* Score Composition Bar (borderless slate-50 block) */}
                <div
                  style={{
                    background: '#f8fafc',
                    borderRadius: 8,
                    padding: '12px 14px',
                  }}
                >
                  <div style={{ fontSize: 12, color: '#374151', fontWeight: 600, marginBottom: 8 }}>
                    Score Weight Distribution
                  </div>
                  <div style={{ display: 'flex', gap: 2, height: 6, borderRadius: 999, overflow: 'hidden', background: '#e2e8f0' }}>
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
                        <span key={m.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: 11.5, color: '#475569' }}>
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

                {/* Module Items (borderless slate-50 blocks) */}
                {modules.map((m) => {
                  const sharePct = totalWeight > 0 ? Math.round((Number(m.weight) / totalWeight) * 100) : 0;
                  return (
                    <div
                      key={m.id}
                      style={{
                        padding: '12px 14px',
                        borderRadius: 8,
                        background: '#f8fafc',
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
          <div style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <label htmlFor="application-cover-note" style={{ fontSize: 14, fontWeight: 600, color: 'var(--color-text)' }}>
                Cover note (optional)
              </label>
              <button
                type="button"
                onClick={() => setShowCoverNoteGuide((openGuide) => !openGuide)}
                aria-expanded={showCoverNoteGuide}
                style={{ border: '1px solid #bfdbfe', borderRadius: 999, background: '#eff6ff', color: '#1d4ed8', padding: '4px 9px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}
              >
                {showCoverNoteGuide ? 'Hide guide' : 'ⓘ Guide'}
              </button>
            </div>
            {showCoverNoteGuide && (
              <div style={{ boxSizing: 'border-box', width: '100%', marginBottom: 8, padding: '9px 11px', border: '1px solid #bfdbfe', borderRadius: 6, background: '#f8fbff', color: '#475569', fontSize: 12.5, lineHeight: 1.5, overflowWrap: 'anywhere' }}>
                This note is sent with your application and can be read by the company reviewing it. Briefly share why you are interested or add relevant context. Your practical assessment and demonstrated skills are assessed separately.
              </div>
            )}
            <Textarea
              id="application-cover-note"
              rows={4}
              value={coverNote}
              onChange={(e) => setCoverNote(e.target.value)}
              placeholder="e.g. I’m interested in this role because I’ve practised electrical wiring in my TVET course and enjoy hands-on troubleshooting."
              maxLength={2000}
            />
          </div>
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
          cancelText="Close"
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
