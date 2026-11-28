import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatSalaryRange } from '../../utils/salary';
import { ResumePicker } from '../../components/resume';
import { Alert, Button, Input, Modal, PageHeader } from '../../components/ui';

/* ─── tiny inline helpers ─────────────────────────────────────────────────── */
const ENGINE_STYLES = {
  video: {
    label: 'Video Criteria',
    bg: '#f0fdf4',
    border: '#86efac',
    color: '#15803d',
    dot: '#22c55e',
  },
  vision: {
    label: 'Trained Vision Model',
    bg: '#eff6ff',
    border: '#93c5fd',
    color: '#1d4ed8',
    dot: '#3b82f6',
  },
};

function EngineBadge({ engine }) {
  const s = engine === 'video_criteria' ? ENGINE_STYLES.video : ENGINE_STYLES.vision;
  return (
    <span style={{
      display: 'inline-flex', alignItems: 'center', gap: 5,
      padding: '3px 10px', borderRadius: 999,
      background: s.bg, border: `1px solid ${s.border}`,
      fontSize: 11.5, fontWeight: 700, color: s.color,
      whiteSpace: 'nowrap',
    }}>
      <span style={{ width: 6, height: 6, borderRadius: '50%', background: s.dot, flexShrink: 0 }} />
      {s.label}
    </span>
  );
}

function InfoPill({ icon, children, color = '#475569', bg = '#f8fafc', border = '#e2e8f0' }) {
  return (
    <div style={{
      display: 'inline-flex', alignItems: 'center', gap: 6,
      padding: '7px 14px', borderRadius: 10,
      background: bg, border: `1px solid ${border}`,
      fontSize: 13.5, fontWeight: 600, color,
    }}>
      <span style={{ fontSize: 15 }}>{icon}</span>
      {children}
    </div>
  );
}

function SectionTitle({ children }) {
  return (
    <div style={{
      fontSize: 13, fontWeight: 700, letterSpacing: '0.07em',
      textTransform: 'uppercase', color: '#94a3b8',
      marginBottom: 10,
    }}>
      {children}
    </div>
  );
}

/* ─── main page ───────────────────────────────────────────────────────────── */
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

  if (loading) return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: 200, color: '#94a3b8', fontSize: 15 }}>
      Loading job details…
    </div>
  );
  if (!job) return <><PageHeader title="Job Details" /><Alert>{resolvedError}</Alert></>;

  const hasAssessments = (job.assessment_modules || []).length > 0;
  const employmentTypeLabel = job.employment_type === 'contract' && job.contract_duration
    ? `Contract · ${job.contract_duration} months`
    : job.employment_type.replace('_', ' ');

  const totalWeight = (job.assessment_modules || []).reduce((sum, m) => sum + (Number(m.weight) || 0), 0);

  return (
    <>
      <PageHeader
        title=""
        action={<Button variant="secondary" onClick={() => navigate('/student/jobs')}>← Back to Job Board</Button>}
      />

      <Alert>{resolvedError}</Alert>
      {!submittedApp && notice && <Alert type="success">{notice}</Alert>}

      {/* ── Success Banner ─────────────────────────────────────────────── */}
      {submittedApp && (
        <div style={{
          marginBottom: 20,
          padding: '16px 20px',
          borderRadius: 14,
          background: 'linear-gradient(135deg, #ecfdf5 0%, #eff6ff 100%)',
          border: '1.5px solid #6ee7b7',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          flexWrap: 'wrap', gap: 12,
          boxShadow: '0 2px 12px rgba(16,185,129,0.08)',
        }}>
          <div>
            <div style={{ fontWeight: 800, fontSize: 16, color: '#065f46' }}>🎉 Application Submitted!</div>
            <div style={{ fontSize: 13, color: '#047857', marginTop: 3 }}>
              {hasAssessments
                ? 'Complete your SkillCam assessment now to boost your ranking.'
                : 'Your application is now under review.'}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {hasAssessments && (
              <Button variant="primary" onClick={() => navigate(`/student/applications/${submittedApp.id}/assessment`)}>
                ▶ Start Assessment
              </Button>
            )}
            <Button onClick={() => navigate(`/student/applications/${submittedApp.id}`)}>
              View Application
            </Button>
          </div>
        </div>
      )}

      {/* ── Hero Card ──────────────────────────────────────────────────── */}
      <div style={{
        borderRadius: 16,
        overflow: 'hidden',
        marginBottom: 20,
        boxShadow: '0 4px 24px rgba(0,0,0,0.07)',
        border: '1px solid #e2e8f0',
      }}>
        {/* gradient stripe */}
        <div style={{
          background: 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 60%, #3b82f6 100%)',
          padding: '28px 28px 20px',
        }}>
          {/* Top meta row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
            <span style={{
              background: 'rgba(255,255,255,0.18)', color: '#fff',
              padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700,
              backdropFilter: 'blur(4px)',
              border: '1px solid rgba(255,255,255,0.25)',
            }}>
              {employmentTypeLabel}
            </span>
            {job.has_applied ? (
              <span style={{
                background: '#16a34a', color: '#fff',
                padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700,
              }}>✓ Applied</span>
            ) : (
              <span style={{
                background: '#10b981', color: '#fff',
                padding: '4px 12px', borderRadius: 999, fontSize: 12, fontWeight: 700,
              }}>Open</span>
            )}
            {job.closing_date && (
              <span style={{ color: 'rgba(255,255,255,0.7)', fontSize: 12 }}>
                Closes {job.closing_date}
              </span>
            )}
          </div>

          {/* Title + company + action */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
            <div style={{ flex: '1 1 260px' }}>
              <h1 style={{
                fontSize: 'clamp(22px, 4vw, 30px)', fontWeight: 900,
                color: '#fff', margin: '0 0 6px', lineHeight: 1.2,
                letterSpacing: '-0.3px',
              }}>
                {job.title}
              </h1>
              <div style={{ fontSize: 15, color: 'rgba(255,255,255,0.8)', fontWeight: 500 }}>
                {job.company?.name || '—'}
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 6 }}>
              <button
                disabled={job.has_applied}
                onClick={() => setOpen(true)}
                style={{
                  height: 44, padding: '0 24px',
                  borderRadius: 10, border: 'none',
                  background: job.has_applied ? 'rgba(255,255,255,0.3)' : '#fff',
                  color: job.has_applied ? 'rgba(255,255,255,0.7)' : '#1d4ed8',
                  fontSize: 14.5, fontWeight: 800,
                  cursor: job.has_applied ? 'not-allowed' : 'pointer',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.12)',
                  transition: 'all 0.15s',
                }}
              >
                {job.has_applied ? 'Already Applied ✓' : 'Apply Now →'}
              </button>
              {hasAssessments && !job.has_applied && (
                <span style={{ fontSize: 11, color: 'rgba(255,255,255,0.65)' }}>
                  Includes {job.assessment_modules.length} SkillCam assessment{job.assessment_modules.length > 1 ? 's' : ''}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Info pills row */}
        <div style={{
          background: '#fff',
          padding: '16px 24px',
          display: 'flex', flexWrap: 'wrap', gap: 10,
          borderTop: '1px solid #e2e8f0',
        }}>
          <InfoPill icon="💰" bg="#ecfdf5" border="#a7f3d0" color="#065f46">
            {formatSalaryRange(job.salary_min, job.salary_max)}
          </InfoPill>
          <InfoPill icon="📍">
            {job.location || 'Remote / Flexible'}
          </InfoPill>
          {job.contract_duration && (
            <InfoPill icon="📅">
              {job.contract_duration} month{job.contract_duration > 1 ? 's' : ''} contract
            </InfoPill>
          )}
          {hasAssessments && (
            <InfoPill icon="🎥" bg="#eff6ff" border="#bfdbfe" color="#1d4ed8">
              {job.assessment_modules.length} Practical Assessment{job.assessment_modules.length > 1 ? 's' : ''}
            </InfoPill>
          )}
        </div>
      </div>

      {/* ── 2-Col Content ──────────────────────────────────────────────── */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
        gap: 18,
        alignItems: 'start',
      }}>
        {/* Left: Description + Requirements */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {/* Description */}
          <div style={{
            background: '#fff', borderRadius: 14,
            border: '1px solid #e2e8f0',
            padding: '22px 24px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
          }}>
            <SectionTitle>Job Description</SectionTitle>
            <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75, color: '#374151', whiteSpace: 'pre-line' }}>
              {job.description}
            </p>
          </div>

          {/* Requirements */}
          <div style={{
            background: '#fff', borderRadius: 14,
            border: '1px solid #e2e8f0',
            padding: '22px 24px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
          }}>
            <SectionTitle>Requirements</SectionTitle>
            {job.requirements ? (
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.75, color: '#374151', whiteSpace: 'pre-line' }}>
                {job.requirements}
              </p>
            ) : (
              <p style={{ margin: 0, fontSize: 14, color: '#94a3b8', fontStyle: 'italic' }}>
                No specific requirements listed.
              </p>
            )}
          </div>
        </div>

        {/* Right: SkillCam Assessments */}
        <div style={{
          background: '#fff', borderRadius: 14,
          border: '1px solid #e2e8f0',
          padding: '22px 24px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.04)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <SectionTitle>SkillCam Assessments</SectionTitle>
            {hasAssessments && (
              <span style={{
                background: '#eff6ff', color: '#1d4ed8',
                padding: '3px 10px', borderRadius: 999,
                fontSize: 12, fontWeight: 700,
              }}>
                {job.assessment_modules.length} module{job.assessment_modules.length > 1 ? 's' : ''}
              </span>
            )}
          </div>

          {!hasAssessments ? (
            <div style={{
              padding: '28px 16px', textAlign: 'center',
              color: '#94a3b8', fontSize: 14,
              background: '#f8fafc', borderRadius: 10,
              border: '1px dashed #e2e8f0',
            }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🎥</div>
              No camera assessments required for this role.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {/* Score bar */}
              <div style={{
                background: 'linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)',
                borderRadius: 10, padding: '12px 14px',
                border: '1px solid #bfdbfe',
                marginBottom: 4,
              }}>
                <div style={{ fontSize: 12, color: '#1d4ed8', fontWeight: 700, marginBottom: 4 }}>
                  📊 Score Composition
                </div>
                <div style={{ display: 'flex', gap: 4, height: 8, borderRadius: 999, overflow: 'hidden', background: '#e2e8f0' }}>
                  {job.assessment_modules.map((m, i) => {
                    const pct = totalWeight > 0 ? (Number(m.weight) / totalWeight) * 100 : 0;
                    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4'];
                    return (
                      <div key={m.id} style={{
                        width: `${pct}%`, background: colors[i % colors.length],
                        transition: 'width 0.4s ease',
                      }} />
                    );
                  })}
                </div>
                <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: '4px 12px' }}>
                  {job.assessment_modules.map((m, i) => {
                    const pct = totalWeight > 0 ? Math.round((Number(m.weight) / totalWeight) * 100) : 0;
                    const colors = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ef4444', '#06b6d4'];
                    return (
                      <span key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 11, color: '#475569' }}>
                        <span style={{ width: 8, height: 8, borderRadius: 2, background: colors[i % colors.length], flexShrink: 0 }} />
                        {m.name} ({pct}%)
                      </span>
                    );
                  })}
                </div>
              </div>

              {/* Module cards */}
              {job.assessment_modules.map((m) => {
                const sharePct = totalWeight > 0 ? Math.round((Number(m.weight) / totalWeight) * 100) : 0;
                const isVideo = m.engine === 'video_criteria';
                return (
                  <div
                    key={m.id}
                    style={{
                      padding: '14px 16px',
                      borderRadius: 12,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      transition: 'box-shadow 0.15s',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a', marginBottom: 4 }}>
                          {m.name}
                        </div>
                        {m.description && (
                          <div style={{ fontSize: 12, color: '#64748b', marginBottom: 6, lineHeight: 1.5 }}>
                            {m.description}
                          </div>
                        )}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <EngineBadge engine={m.engine} />
                          <span style={{ fontSize: 11.5, color: '#94a3b8' }}>
                            Weight {m.weight} · {sharePct}% of score
                          </span>
                        </div>
                      </div>
                      <span style={{
                        padding: '4px 10px', borderRadius: 999,
                        fontSize: 11.5, fontWeight: 700, whiteSpace: 'nowrap',
                        background: m.is_required ? '#eff6ff' : '#f1f5f9',
                        color: m.is_required ? '#1d4ed8' : '#64748b',
                        border: `1px solid ${m.is_required ? '#bfdbfe' : '#e2e8f0'}`,
                      }}>
                        {m.is_required ? 'Required' : 'Optional'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* ── Apply Modal ────────────────────────────────────────────────── */}
      {open && (
        <Modal title="Apply for this job" confirmText="Submit Application" busy={saving} onClose={() => setOpen(false)} onConfirm={apply}>
          <p style={{ fontSize: 14, color: '#64748b', margin: '0 0 12px' }}>
            Applying for <strong>{job.title}</strong> at <strong>{job.company?.name}</strong>.
          </p>
          {hasAssessments && (
            <div style={{
              padding: '10px 12px', background: '#eff6ff',
              borderRadius: 8, border: '1px solid #bfdbfe',
              marginBottom: 14, fontSize: 13, color: '#1e40af',
            }}>
              💡 <strong>Note:</strong> This position includes {job.assessment_modules.length} practical assessment(s). You will be guided to complete the camera assessment right after submitting.
            </div>
          )}
          <Input label="Cover note (optional)" value={coverNote} onChange={(e) => setCoverNote(e.target.value)} />
          <div style={{ marginTop: 14 }}>
            <ResumePicker onChange={setResumeFile} />
          </div>
        </Modal>
      )}

      {/* ── Post-Apply Modal ───────────────────────────────────────────── */}
      {submittedApp && (
        <Modal
          title="Application Submitted! What's Next?"
          confirmText={hasAssessments ? '▶ Start Assessment Now' : 'View My Application'}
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
            <div style={{
              display: 'flex', alignItems: 'center', gap: 12,
              padding: '12px 14px', background: '#f0fdf4',
              border: '1px solid #bbf7d0', borderRadius: 8,
            }}>
              <span style={{ fontSize: 28 }}>🎉</span>
              <div>
                <strong style={{ color: '#166534', fontSize: 15 }}>
                  Application sent to {job.company?.name || 'employer'}
                </strong>
                <div style={{ fontSize: 13, color: '#15803d', marginTop: 2 }}>
                  Role: <strong>{job.title}</strong>
                </div>
              </div>
            </div>

            {hasAssessments ? (
              <div style={{ padding: 14, background: '#eff6ff', border: '1.5px solid #93c5fd', borderRadius: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <span style={{ fontSize: 18 }}>📹</span>
                  <strong style={{ color: '#1e3a8a', fontSize: 14.5 }}>
                    Next Step: Complete SkillCam Assessment
                  </strong>
                </div>
                <p style={{ margin: '0 0 10px', fontSize: 13, color: '#1e40af', lineHeight: 1.5 }}>
                  This role requires <strong>{job.assessment_modules.length} visual skill demonstration(s)</strong>.
                  Completing your assessment lets the employer see your verified performance score.
                </p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {job.assessment_modules.map((m) => (
                    <span key={m.id} style={{
                      fontSize: 11.5, background: '#dbeafe', color: '#1e40af',
                      padding: '3px 8px', borderRadius: 4, fontWeight: 600,
                    }}>
                      ✓ {m.name}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <p style={{ fontSize: 14, color: '#475569', margin: 0 }}>
                No practical assessments required for this job. Track your application status in &ldquo;My Applications&rdquo;.
              </p>
            )}

            <div style={{ fontSize: 13, color: '#64748b' }}>
              You can also{' '}
              <button
                type="button"
                onClick={() => navigate(`/student/applications/${submittedApp.id}`)}
                style={{
                  background: 'none', border: 0, padding: 0,
                  color: '#2563eb', textDecoration: 'underline',
                  cursor: 'pointer', fontWeight: 600,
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
