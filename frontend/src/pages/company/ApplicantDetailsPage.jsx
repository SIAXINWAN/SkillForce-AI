import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { ResumeFileActions } from '../../components/resume';
import { Alert, Button, Card, Modal, PageHeader, Textarea } from '../../components/ui';

function summarizeTimeline(timeline) {
  if (!timeline || timeline.length === 0) return [];
  const segments = [];
  let current = { label: timeline[0].label, start: timeline[0].t, end: timeline[0].t };
  for (let i = 1; i < timeline.length; i += 1) {
    const item = timeline[i];
    if (item.label === current.label) {
      current.end = item.t;
    } else {
      segments.push({ ...current });
      current = { label: item.label, start: item.t, end: item.t };
    }
  }
  segments.push(current);
  return segments;
}

function formatInterviewTime(isoString) {
  if (!isoString) return '-';
  try {
    const d = new Date(isoString);
    return d.toLocaleString('en-US', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZoneName: 'short',
    });
  } catch {
    return isoString;
  }
}

export default function ApplicantDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [status, setStatus] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [proofEvidence, setProofEvidence] = useState(null);
  const [showCalcModal, setShowCalcModal] = useState(false);

  // Hiring Pipeline & Flowchart state
  const [targetStage, setTargetStage] = useState(null);
  const [showStatusModal, setShowStatusModal] = useState(false);
  const [modalError, setModalError] = useState('');
  const [interviewAt, setInterviewAt] = useState('');
  const [interviewDetails, setInterviewDetails] = useState('');

  useEffect(() => {
    client.get(`/company/applications/${id}`)
      .then((res) => {
        const app = res.data.data;
        setData(app);
        setStatus(app.status);
        setNotes(app.company_notes || '');
        if (app.interview?.at) {
          try {
            setInterviewAt(new Date(app.interview.at).toISOString().slice(0, 16));
          } catch {
            setInterviewAt('');
          }
        }
        if (app.interview?.details) {
          setInterviewDetails(app.interview.details);
        }
      })
      .catch((err) => setError(parseApiError(err).message));
  }, [id]);

  // Auto-poll if any assessment result is currently processing Gemini VLM analysis in the background
  useEffect(() => {
    const hasProcessing = data?.assessment_results?.some(
      (r) => r.vlm_status === 'processing'
    );
    if (!hasProcessing) return;

    const interval = setInterval(async () => {
      try {
        const res = await client.get(`/company/applications/${id}`);
        const freshApp = res.data.data;
        setData(freshApp);
        // Also update open proof evidence modal live
        if (proofEvidence) {
          const freshResult = freshApp.assessment_results?.find(
            (r) => r.assessment_module_id === proofEvidence.assessment_module_id
          );
          if (freshResult) {
            setProofEvidence(freshResult);
          }
        }
      } catch (err) {
        console.error('Polling for VLM results failed', err);
      }
    }, 2500);

    return () => clearInterval(interval);
  }, [id, data, proofEvidence]);

  const saveNotesOnly = async () => {
    setSaving(true);
    try {
      const res = await client.patch(`/company/applications/${id}/status`, { status, company_notes: notes });
      setData(res.data.data);
      setNotice('Private hiring notes saved.');
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setSaving(false);
    }
  };

  const getMinDateTime = () => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  };

  const getDefaultFutureDateTime = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(10, 0, 0, 0);
    tomorrow.setMinutes(tomorrow.getMinutes() - tomorrow.getTimezoneOffset());
    return tomorrow.toISOString().slice(0, 16);
  };

  const requestStatusChange = (newStatus) => {
    setModalError('');
    setTargetStage(newStatus);
    if (newStatus === 'interviewing') {
      if (!interviewAt || new Date(interviewAt).getTime() <= Date.now()) {
        setInterviewAt(getDefaultFutureDateTime());
      }
    }
    setShowStatusModal(true);
  };

  const confirmStatusChange = async () => {
    if (!targetStage) return;
    setSaving(true);
    setModalError('');
    setError('');

    const payload = {
      status: targetStage,
      company_notes: notes,
    };
    if (targetStage === 'interviewing') {
      if (!interviewAt) {
        setModalError('Please select an interview date and time.');
        setSaving(false);
        return;
      }
      const parsedDate = new Date(interviewAt);
      if (isNaN(parsedDate.getTime())) {
        setModalError('Invalid interview date and time format.');
        setSaving(false);
        return;
      }
      if (parsedDate.getTime() <= Date.now()) {
        setModalError('The interview time must be in the future.');
        setSaving(false);
        return;
      }
      payload.interview_at = parsedDate.toISOString();
      payload.interview_details = interviewDetails || null;
    }

    try {
      const res = await client.patch(`/company/applications/${id}/status`, payload);
      setData(res.data.data);
      setStatus(res.data.data.status);
      setNotice(`Application moved to "${res.data.data.status}".`);
      setShowStatusModal(false);
      setTargetStage(null);
      setModalError('');
    } catch (err) {
      const parsed = parseApiError(err);
      // Display error inside the modal!
      setModalError(parsed.message || 'Failed to update application status.');
    } finally {
      setSaving(false);
    }
  };

  if (!data) {
    return (
      <>
        <PageHeader
          title="Applicant Details"
          breadcrumbs={[{ label: 'Job Applicants', to: '/company/applicants' }, { label: 'Applicant Details' }]}
        />
        {error ? <Alert>{error}</Alert> : <Card><div className="empty-state">Loading applicant details...</div></Card>}
      </>
    );
  }
  const hired = data.status === 'hired';

  return (
    <>
      <PageHeader
        title="Applicant Details"
        breadcrumbs={[
          { label: 'Job Applicants', onClick: () => navigate(-1) },
          { label: data.student?.name || 'Applicant Details' },
        ]}
      />
      <Alert type="success">{notice}</Alert>
      <Alert>{error}</Alert>
      <Card>
        <h2>{data.student?.name}</h2>
        <p className="text-muted">
          {[data.student?.email, data.student?.institution, data.student?.programme].filter(Boolean).join(' · ')}
        </p>
        <p><strong>Cover note:</strong> {data.cover_note || 'No cover note.'}</p>

        {/* Candidate Resume */}
        <div style={{
          marginTop: '12px',
          marginBottom: '8px',
          padding: '12px 16px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          borderRadius: '8px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
        }}>
          <div>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Candidate Resume
            </span>
            <div style={{ marginTop: 2 }}>
              {data.resume ? (
                <span style={{ fontSize: '14.5px', fontWeight: 600, color: '#1e293b' }}>
                  📄 {data.resume.name}
                </span>
              ) : (
                <span className="text-muted" style={{ fontSize: '13.5px' }}>
                  No resume attached by candidate.
                </span>
              )}
            </div>
          </div>
          {data.resume && (
            <ResumeFileActions
              url={`/company/applications/${data.id}/resume`}
              name={data.resume.name}
            />
          )}
        </div>

        {/* Visual Skills Summary Banner & Average Calculation */}
        {data.assessment_results && data.assessment_results.length > 0 && (() => {
          const totalResults = data.assessment_results.length;
          const passedCount = data.assessment_results.filter((r) => r.passed).length;
          const sopResults = data.assessment_results.filter(
            (r) => r.assessment_module?.assessment_type === 'sop_sequence' || Boolean(r.sop)
          );
          const totalSopModules = sopResults.length;
          const sopCompliantCount = sopResults.filter((r) => r.sop?.compliant).length;

          return (
            <div
              style={{
                marginTop: '24px',
                marginBottom: '16px',
                padding: '16px 20px',
                background: 'linear-gradient(135deg, #f8fafc 0%, #f1f5f9 100%)',
                border: '1px solid #cbd5e1',
                borderRadius: 12,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 16,
              }}
            >
              <div>
                <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Candidate Overall SkillCam Match
                </div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginTop: 4 }}>
                  <span style={{ fontSize: '28px', fontWeight: 800, color: '#0f172a' }}>
                    {data.job_match_percent !== null ? `${data.job_match_percent}%` : 'Pending'}
                  </span>
                  <span style={{ fontSize: '13px', color: '#64748b' }}>
                    ({passedCount} of {totalResults} module{totalResults > 1 ? 's' : ''} passed)
                  </span>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 16, alignItems: 'center', flexWrap: 'wrap' }}>
                {totalSopModules > 0 && (
                  <div style={{ textAlign: 'center', padding: '0 12px', borderRight: '1px solid #cbd5e1' }}>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>SOP Compliance</div>
                    <div style={{ fontSize: '18px', fontWeight: 700, color: sopCompliantCount === totalSopModules ? '#16a34a' : '#dc2626' }}>
                      {sopCompliantCount}/{totalSopModules}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setShowCalcModal(true)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderRadius: 6,
                    background: '#ffffff',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    fontWeight: 600,
                    color: '#1e40af',
                    cursor: 'pointer',
                  }}
                  title="Click to view Job Match calculation breakdown"
                >
                  ⓘ Calculation Details
                </button>
              </div>
            </div>
          );
        })()}

        <h3 style={{ marginTop: '20px', marginBottom: '14px' }}>Visual Skill Assessments</h3>

        {data.job?.has_assessment_modules && data.assessment_results?.length > 0 && !data.assessments_submitted_at && !['interviewing', 'hired', 'rejected'].includes(data.status) && (
          <div
            style={{
              marginBottom: 14,
              padding: '10px 14px',
              borderRadius: 8,
              background: '#fffbeb',
              border: '1px solid #fde68a',
              fontSize: 13,
              color: '#92400e',
              lineHeight: 1.5,
            }}
          >
            <strong>In Progress (Awaiting Final Submission)</strong> — The candidate can still retake eligible modules and has not clicked &ldquo;Submit Final Assessment&rdquo; yet. Moving the candidate to Interviewing, Hired, or Rejected will automatically lock their current scores.
          </div>
        )}

        {(!data.assessment_results || data.assessment_results.length === 0) ? (
          <div className="empty-state" style={{ padding: '24px 0' }}>
            No visual skill assessments completed yet.
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {data.assessment_results.map((row) => (
              <div
                key={row.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '14px 18px',
                  background: '#ffffff',
                  border: '1px solid #e2e8f0',
                  borderRadius: 10,
                  boxShadow: '0 1px 3px rgba(0,0,0,0.03)',
                  gap: 16,
                  flexWrap: 'wrap',
                }}
              >
                {/* Left: Thumbnail with status pill + Module Info */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 260, flex: '1 1 320px' }}>
                  <div
                    style={{ position: 'relative', flexShrink: 0, cursor: row.evidence_url ? 'pointer' : 'default' }}
                    onClick={() => row.evidence_url && setProofEvidence(row)}
                    title={row.evidence_url ? 'Click to inspect visual proof' : undefined}
                  >
                    {row.evidence_url ? (
                      <img
                        src={row.evidence_url}
                        alt="Proof thumbnail"
                        style={{
                          width: 84,
                          height: 58,
                          objectFit: 'cover',
                          borderRadius: 8,
                          border: '1px solid #cbd5e1',
                          display: 'block',
                        }}
                      />
                    ) : (
                      <div
                        style={{
                          width: 84,
                          height: 58,
                          background: '#e2e8f0',
                          borderRadius: 8,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontSize: '11px',
                          color: '#64748b',
                        }}
                      >
                        No Frame
                      </div>
                    )}
                    <span
                      style={{
                        position: 'absolute',
                        bottom: -3,
                        right: -3,
                        padding: '1px 6px',
                        borderRadius: 4,
                        fontSize: '10px',
                        fontWeight: 800,
                        background: row.passed ? '#16a34a' : '#dc2626',
                        color: '#ffffff',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
                      }}
                    >
                      {row.passed ? 'PASSED' : 'FAILED'}
                    </span>
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: '15px', color: '#0f172a' }}>{row.module_name}</strong>
                      <span className="badge" style={{ fontSize: '11px', background: row.assessment_type === 'sop_sequence' ? '#eff6ff' : '#f1f5f9', color: row.assessment_type === 'sop_sequence' ? '#1d4ed8' : '#334155' }}>
                        {row.assessment_type === 'sop_sequence' ? '🔄 Sequential SOP' : '🎯 Single Action'}
                      </span>
                      <span
                        style={{
                          fontSize: '12px',
                          fontWeight: 700,
                          color: row.passed ? '#16a34a' : '#dc2626',
                          background: row.passed ? '#f0fdf4' : '#fef2f2',
                          padding: '2px 8px',
                          borderRadius: 4,
                          border: `1px solid ${row.passed ? '#bbf7d0' : '#fecdd3'}`,
                        }}
                      >
                        Score: {row.skillcam_score}%
                      </span>
                      {row.sop && (
                        <span
                          style={{
                            fontSize: '12px',
                            fontWeight: 600,
                            color: row.sop.compliant ? '#166534' : '#991b1b',
                            background: row.sop.compliant ? '#f0fdf4' : '#fef2f2',
                            padding: '2px 8px',
                            borderRadius: 4,
                            border: `1px solid ${row.sop.compliant ? '#bbf7d0' : '#fecdd3'}`,
                          }}
                        >
                          SOP: {row.sop.compliant ? 'Followed ✓' : 'Violation ⚠'}
                        </span>
                      )}
                    </div>

                    <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4 }}>
                      {row.completed_at ? new Date(row.completed_at).toLocaleString('en-US') : 'Completed'}
                    </div>

                    {row.ai_evaluation?.summary && (
                      <div style={{ fontSize: '12.5px', color: '#334155', marginTop: 4, lineHeight: 1.4 }}>
                        {row.ai_evaluation.summary}
                      </div>
                    )}
                  </div>
                </div>

                {/* Right: Clean View Proof Button */}
                <div style={{ flexShrink: 0 }}>
                  <Button
                    size="sm"
                    variant="primary"
                    onClick={() => setProofEvidence(row)}
                    style={{ fontWeight: 600, padding: '7px 14px' }}
                  >
                    View Visual Proof →
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {hired && <Alert type="info">This application is hired and can no longer be changed.</Alert>}

        {/* HIRING PIPELINE & PROGRESS FLOW CHART */}
        <div style={{ marginTop: 28, paddingTop: 20, borderTop: '2px solid #e2e8f0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
            <h3 style={{ margin: 0, fontSize: '16px', fontWeight: 700, color: '#0f172a' }}>
              Hiring Pipeline Progress Flow
            </h3>
            <span style={{ fontSize: '12px', color: '#64748b' }}>
              Step-by-step candidate progression with automated student notifications
            </span>
          </div>

          {/* Stepper Pipeline Flow Chart */}
          {(() => {
            const PIPELINE_STAGES = [
              { key: 'pending', short: '1. Review' },
              { key: 'shortlisted', short: '2. Shortlisted' },
              { key: 'interviewing', short: '3. Interview' },
              { key: 'hired', short: '4. Hired 🎉' },
            ];
            const STAGE_INDEX = { pending: 0, shortlisted: 1, interviewing: 2, hired: 3 };
            const currentIdx = STAGE_INDEX[status] ?? (status === 'rejected' ? -1 : status === 'hold_kiv' ? 0.5 : 0);

            return (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px 20px',
                  background: '#f8fafc',
                  border: '1.5px solid #e2e8f0',
                  borderRadius: 12,
                  gap: 8,
                  flexWrap: 'wrap',
                }}
              >
                {PIPELINE_STAGES.map((step, idx) => {
                  const isCurrent = status === step.key;
                  const isDone = currentIdx > idx;

                  return (
                    <div key={step.key} style={{ display: 'flex', alignItems: 'center', flex: '1 1 140px', minWidth: 130 }}>
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 10,
                          padding: '8px 12px',
                          borderRadius: 8,
                          background: isCurrent ? '#eff6ff' : isDone ? '#f0fdf4' : '#ffffff',
                          border: `1.5px solid ${isCurrent ? '#3b82f6' : isDone ? '#86efac' : '#cbd5e1'}`,
                          width: '100%',
                          boxShadow: isCurrent ? '0 2px 6px rgba(59, 130, 246, 0.2)' : 'none',
                        }}
                      >
                        <div
                          style={{
                            width: 26,
                            height: 26,
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontSize: '12px',
                            fontWeight: 800,
                            background: isCurrent ? '#2563eb' : isDone ? '#16a34a' : '#e2e8f0',
                            color: isCurrent || isDone ? '#ffffff' : '#64748b',
                            flexShrink: 0,
                          }}
                        >
                          {isDone ? '✓' : idx + 1}
                        </div>
                        <div style={{ lineHeight: 1.2 }}>
                          <div style={{ fontSize: '12.5px', fontWeight: isCurrent ? 800 : 600, color: isCurrent ? '#1e40af' : isDone ? '#166534' : '#475569' }}>
                            {step.short}
                          </div>
                          <div style={{ fontSize: '10.5px', color: isCurrent ? '#2563eb' : '#64748b' }}>
                            {isCurrent ? 'Current Stage' : isDone ? 'Completed' : 'Upcoming'}
                          </div>
                        </div>
                      </div>
                      {idx < PIPELINE_STAGES.length - 1 && (
                        <div style={{ padding: '0 6px', color: isDone ? '#16a34a' : '#cbd5e1', fontWeight: 800, fontSize: '14px' }}>
                          →
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}

          {/* Off-ramp Banner if currently Hold or Rejected */}
          {status === 'hold_kiv' && (
            <div style={{ marginTop: 12, padding: '10px 16px', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, color: '#b45309', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
              ⏸ Candidate is currently on Hold (KIV). Not progressing in pipeline.
            </div>
          )}
          {status === 'rejected' && (
            <div style={{ marginTop: 12, padding: '10px 16px', background: '#fef2f2', border: '1px solid #fecdd3', borderRadius: 8, color: '#dc2626', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
              ✕ Candidate application was Rejected.
            </div>
          )}

          {/* Scheduled Interview Details Card */}
          {data.interview && (
            <div
              style={{
                marginTop: 14,
                padding: '16px 20px',
                background: '#f0f9ff',
                border: '1.5px solid #bae6fd',
                borderRadius: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: '18px' }}>📅</span>
                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#0369a1' }}>
                    Scheduled Interview Information
                  </span>
                </div>
                <span className="badge badge-purple" style={{ fontSize: '11px', fontWeight: 600 }}>
                  Confirmed Session
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 12, marginTop: 4 }}>
                <div style={{ background: '#ffffff', padding: '10px 14px', borderRadius: 8, border: '1px solid #e0f2fe' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                    Date & Time
                  </div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#0c4a6e', marginTop: 2 }}>
                    🕒 {formatInterviewTime(data.interview.at)}
                  </div>
                </div>
                <div style={{ background: '#ffffff', padding: '10px 14px', borderRadius: 8, border: '1px solid #e0f2fe' }}>
                  <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>
                    Location / Meeting Link / Notes
                  </div>
                  <div style={{ fontSize: '13px', color: '#334155', marginTop: 2, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>
                    {data.interview.details ? (
                      data.interview.details.startsWith('http') ? (
                        <a href={data.interview.details} target="_blank" rel="noopener noreferrer" style={{ color: '#0284c7', fontWeight: 600, textDecoration: 'underline' }}>
                          🔗 {data.interview.details}
                        </a>
                      ) : (
                        <span>📍 {data.interview.details}</span>
                      )
                    ) : (
                      <span className="text-muted" style={{ fontStyle: 'italic' }}>No additional meeting link or notes provided.</span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Current Stage Guidance & Direct Action Controls */}
          <div style={{ marginTop: 14, padding: '18px 20px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: 10, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 14 }}>
            <div>
              <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>
                Active Next Action:
              </div>
              <div style={{ fontSize: '13.5px', color: '#0f172a', fontWeight: 600, marginTop: 2 }}>
                {status === 'pending' && 'Candidate is in Review. Inspect the visual proof above, then move to Shortlisted.'}
                {status === 'shortlisted' && 'Candidate is Shortlisted! Schedule an interview with date and meeting link.'}
                {status === 'interviewing' && 'Interview is scheduled. After conducting the interview, you can hire candidate or reject.'}
                {status === 'hired' && '🎉 Candidate has been successfully hired! Worker profile is active.'}
                {status === 'hold_kiv' && 'Candidate is in reserve. You can resume them back to Shortlisted or Review.'}
                {status === 'rejected' && 'Application is closed. You can reconsider and reopen review if necessary.'}
              </div>
            </div>

            {/* Stage Progression Buttons */}
            <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
              {status === 'pending' && (
                <>
                  <Button
                    variant="primary"
                    onClick={() => requestStatusChange('shortlisted')}
                    disabled={saving}
                    style={{ fontWeight: 700, padding: '8px 16px' }}
                  >
                    👉 Move to Shortlisted →
                  </Button>
                  <Button
                    onClick={() => requestStatusChange('hold_kiv')}
                    disabled={saving}
                    style={{ fontSize: '12.5px' }}
                  >
                    ⏸ Put on Hold (KIV)
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => requestStatusChange('rejected')}
                    disabled={saving}
                    style={{ fontSize: '12.5px' }}
                  >
                    ✕ Reject Candidate
                  </Button>
                </>
              )}

              {status === 'shortlisted' && (
                <>
                  <Button
                    variant="primary"
                    onClick={() => requestStatusChange('interviewing')}
                    disabled={saving}
                    style={{ fontWeight: 700, padding: '8px 16px' }}
                  >
                    📅 Schedule Interview (Next Step) →
                  </Button>
                  <Button
                    onClick={() => requestStatusChange('hold_kiv')}
                    disabled={saving}
                    style={{ fontSize: '12.5px' }}
                  >
                    ⏸ Put on Hold (KIV)
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => requestStatusChange('rejected')}
                    disabled={saving}
                    style={{ fontSize: '12.5px' }}
                  >
                    ✕ Reject Candidate
                  </Button>
                </>
              )}

              {status === 'interviewing' && (
                <>
                  <Button
                    variant="primary"
                    onClick={() => requestStatusChange('hired')}
                    disabled={saving}
                    style={{
                      background: 'linear-gradient(135deg, #16a34a, #15803d)',
                      borderColor: '#15803d',
                      color: '#ffffff',
                      fontWeight: 700,
                      padding: '8px 18px',
                      boxShadow: '0 2px 6px rgba(22, 163, 74, 0.3)',
                    }}
                  >
                    🎉 Hire Candidate (Offer Job) →
                  </Button>
                  <Button
                    onClick={() => requestStatusChange('interviewing')}
                    disabled={saving}
                    style={{ fontSize: '12.5px' }}
                  >
                    ✏️ Reschedule Interview
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => requestStatusChange('rejected')}
                    disabled={saving}
                    style={{ fontSize: '12.5px' }}
                  >
                    ✕ Reject Candidate
                  </Button>
                </>
              )}

              {status === 'hold_kiv' && (
                <>
                  <Button
                    variant="primary"
                    onClick={() => requestStatusChange('shortlisted')}
                    disabled={saving}
                  >
                    Move to Shortlisted
                  </Button>
                  <Button
                    onClick={() => requestStatusChange('pending')}
                    disabled={saving}
                  >
                    Return to Review
                  </Button>
                  <Button
                    variant="danger"
                    onClick={() => requestStatusChange('rejected')}
                    disabled={saving}
                  >
                    ✕ Reject Candidate
                  </Button>
                </>
              )}

              {status === 'rejected' && (
                <Button
                  onClick={() => requestStatusChange('pending')}
                  disabled={saving}
                >
                  ↩ Reopen Review (Reconsider)
                </Button>
              )}
            </div>
          </div>

          {/* Company Private Hiring Notes */}
          <div style={{ marginTop: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
              <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text)', margin: 0 }}>
                Company Private Hiring Notes
              </label>
              <Button
                size="sm"
                variant="default"
                disabled={saving}
                onClick={saveNotesOnly}
                style={{ fontSize: '12px', padding: '4px 10px' }}
              >
                {saving ? 'Saving...' : 'Save Notes'}
              </Button>
            </div>
            <Textarea
              rows={3}
              value={notes}
              disabled={hired || saving}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add private evaluation notes about this candidate (visible only to your hiring team)..."
            />
          </div>
        </div>
      </Card>

      {/* Confirmation & Notification Preview Modal for Status Changes */}
      {showStatusModal && (
        <Modal
          title={`Confirm Pipeline Action: Move to ${targetStage?.toUpperCase()}`}
          onClose={() => setShowStatusModal(false)}
          size="md"
          actions={
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', width: '100%' }}>
              <Button onClick={() => setShowStatusModal(false)} disabled={saving}>
                Cancel
              </Button>
              <Button
                variant={targetStage === 'rejected' ? 'danger' : 'primary'}
                onClick={confirmStatusChange}
                disabled={saving}
                style={{ fontWeight: 700 }}
              >
                {saving ? 'Updating...' : `Confirm & Move to ${targetStage}`}
              </Button>
            </div>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {modalError && <Alert>{modalError}</Alert>}

            <div style={{ padding: '12px 16px', background: targetStage === 'rejected' ? '#fef2f2' : '#f0fdf4', borderRadius: 8, border: `1px solid ${targetStage === 'rejected' ? '#fecdd3' : '#bbf7d0'}` }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: targetStage === 'rejected' ? '#991b1b' : '#166534' }}>
                Candidate: {data.student?.name}
              </div>
              <div style={{ fontSize: '12px', color: targetStage === 'rejected' ? '#b91c1c' : '#15803d', marginTop: 2 }}>
                Job Vacancy: {data.job?.title || 'Selected Position'}
              </div>
            </div>

            {/* Notification Preview */}
            <div style={{ padding: '12px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                📨 Automated Candidate Notification Preview:
              </div>
              <div style={{ fontSize: '13px', color: '#0f172a', marginTop: 4, fontStyle: 'italic', lineHeight: 1.5 }}>
                {targetStage === 'shortlisted' && `"You have been shortlisted for ${data.job?.title || 'the job'} at ${data.job?.company_name || 'the company'}."`}
                {targetStage === 'interviewing' && `"${data.job?.company_name || 'The company'} would like to interview you for ${data.job?.title || 'the job'}. Details and schedule attached."`}
                {targetStage === 'hired' && `"Congratulations! You have been officially hired for ${data.job?.title || 'the job'}. Welcome aboard!"`}
                {targetStage === 'rejected' && `"Thank you for applying for ${data.job?.title || 'the job'}. You were not selected for this opening."`}
                {targetStage === 'hold_kiv' && `🔒 Internal only. Candidate is placed in reserve; no notification will be sent.`}
                {targetStage === 'pending' && `🔒 Internal only. Candidate review status reopened; no notification will be sent.`}
              </div>
            </div>

            {/* Inputs for Interview if target is interviewing */}
            {targetStage === 'interviewing' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12, padding: '12px 14px', background: '#eff6ff', borderRadius: 8, border: '1px solid #bfdbfe' }}>
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#1e40af' }}>
                  Interview Schedule & Meeting Details (Required):
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#1e40af', display: 'block', marginBottom: 4 }}>
                    Interview Date & Time *
                  </label>
                  <input
                    type="datetime-local"
                    className="input"
                    min={getMinDateTime()}
                    value={interviewAt}
                    onChange={(e) => {
                      setInterviewAt(e.target.value);
                      if (modalError) setModalError('');
                    }}
                    required
                  />
                </div>
                <div>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#1e40af', display: 'block', marginBottom: 4 }}>
                    Meeting Link or Office Location (Optional)
                  </label>
                  <input
                    type="text"
                    className="input"
                    value={interviewDetails}
                    onChange={(e) => setInterviewDetails(e.target.value)}
                    placeholder="e.g. Google Meet: https://meet.google.com/xyz or Room 302"
                  />
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {proofEvidence && (
        <Modal
          title={`Visual Proof: ${proofEvidence.module_name}`}
          confirmText="Close"
          size="lg"
          onClose={() => setProofEvidence(null)}
          onConfirm={() => setProofEvidence(null)}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            {/* Top Summary Banner */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 10,
              padding: '12px 16px',
              background: proofEvidence.passed ? '#f0fdf4' : '#fef2f2',
              borderRadius: 8,
              border: `1px solid ${proofEvidence.passed ? '#bbf7d0' : '#fecdd3'}`,
            }}>
              <div>
                <span style={{ fontSize: '15px', fontWeight: 700, color: proofEvidence.passed ? '#166534' : '#991b1b' }}>
                  Result: {proofEvidence.passed ? 'PASSED ✓' : 'FAILED ✗'}
                </span>
                <span style={{ marginLeft: 12, fontSize: '13px', color: '#475569' }}>
                  Final Score: <strong>{proofEvidence.skillcam_score}%</strong>
                  {proofEvidence.vlm_quality_score !== null && proofEvidence.ai_evaluation?.provider === 'gemini' ? (
                    <span style={{ fontSize: '12px', color: '#64748b', marginLeft: 6 }}>
                      {proofEvidence.machine_score !== null && proofEvidence.machine_score !== undefined
                        ? `(Physical: ${proofEvidence.machine_score}% • Gemini VLM: ${proofEvidence.vlm_quality_score}%)`
                        : `(Zero-Training Gemini Video VLM: ${proofEvidence.vlm_quality_score}%)`}
                    </span>
                  ) : (
                    <span style={{ fontSize: '12px', color: '#64748b', marginLeft: 6 }}>
                      (Edge Vision Engine)
                    </span>
                  )}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span className="badge" style={{ fontSize: '11.5px', background: proofEvidence.assessment_type === 'sop_sequence' ? '#eff6ff' : '#f1f5f9', color: proofEvidence.assessment_type === 'sop_sequence' ? '#1d4ed8' : '#334155' }}>
                  {proofEvidence.assessment_type === 'sop_sequence' ? '🔄 Sequential SOP' : '🎯 Single Action'}
                </span>
                {proofEvidence.sop && (
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 600,
                      padding: '2px 8px',
                      borderRadius: 4,
                      background: proofEvidence.sop.compliant ? '#dcfce7' : '#fee2e2',
                      color: proofEvidence.sop.compliant ? '#166534' : '#991b1b',
                    }}
                  >
                    SOP Sequence: {proofEvidence.sop.compliant ? 'Followed ✓' : 'Violation ⚠'}
                  </span>
                )}
              </div>
            </div>

            {/* Background VLM In-Progress Notification */}
            {proofEvidence.vlm_status === 'processing' && (
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 14px',
                background: '#eff6ff',
                borderRadius: 8,
                border: '1px solid #bfdbfe',
                fontSize: '13px',
                color: '#1d4ed8',
              }}>
                <span style={{ display: 'inline-block', width: 8, height: 8, borderRadius: '50%', background: '#2563eb' }} />
                <span><strong>AI Quality Analysis in progress...</strong> Evaluating demonstration postures and company scoring rubrics. This updates automatically.</span>
              </div>
            )}

            {/* Concise AI Verdict */}
            {proofEvidence.ai_evaluation?.summary && (
              <div style={{ padding: '10px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: '13px', color: '#1e293b' }}>
                <strong style={{ color: '#0f172a' }}>AI Takeaway: </strong>
                {proofEvidence.ai_evaluation.summary}
              </div>
            )}

            {/* Enterprise Scoring Rubrics Breakdown */}
            {Array.isArray(proofEvidence.scoring_rubrics) && proofEvidence.scoring_rubrics.length > 0 && (
              <div style={{ padding: '12px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                  <strong style={{ fontSize: '13px', color: '#0f172a' }}>
                    ✨ Company Quality Standards & Rubric Scores (Gemini VLM):
                  </strong>
                  {proofEvidence.vlm_quality_score !== null && (
                    <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#2563eb' }}>
                      Overall VLM Rating: {proofEvidence.vlm_quality_score}%
                    </span>
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {proofEvidence.scoring_rubrics.map((r, i) => {
                    const score = Number(r.score) || 0;
                    const isGood = score >= 75;
                    const isFair = score >= 60;
                    return (
                      <div key={i} style={{ padding: '8px 12px', background: '#ffffff', borderRadius: 6, border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '12.5px' }}>
                          <span style={{ fontWeight: 600, color: '#1e293b' }}>
                            {r.title} <span style={{ color: '#64748b', fontWeight: 400 }}>({r.weight}%)</span>
                          </span>
                          <span style={{ fontWeight: 700, color: isGood ? '#16a34a' : isFair ? '#d97706' : '#dc2626' }}>
                            {score.toFixed(1)}%
                          </span>
                        </div>
                        <div style={{ height: 6, background: '#f1f5f9', borderRadius: 3, margin: '6px 0 4px', overflow: 'hidden' }}>
                          <div
                            style={{
                              width: `${Math.min(100, score)}%`,
                              height: '100%',
                              background: isGood ? '#22c55e' : isFair ? '#f59e0b' : '#ef4444',
                              borderRadius: 3,
                            }}
                          />
                        </div>
                        {r.comment && (
                          <div style={{ fontSize: '11.5px', color: '#475569', fontStyle: 'italic', lineHeight: 1.4 }}>
                            &quot;{r.comment}&quot;
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SOP Violations Callout (Only if there are real violations) */}
            {proofEvidence.sop?.violations && proofEvidence.sop.violations.length > 0 && (
              <div style={{ padding: '10px 14px', background: '#fff1f2', borderRadius: 6, border: '1px solid #fecdd3', fontSize: '12.5px', color: '#be123c' }}>
                <strong style={{ display: 'block', marginBottom: 4 }}>⚠ SOP Sequence Issues:</strong>
                {proofEvidence.sop.violations.map((msg, i) => (
                  <div key={i}>• {msg}</div>
                ))}
              </div>
            )}

            {/* Phase 3 Video VLM: Full Recorded Video & Temporal Action Sentence Log */}
            {(proofEvidence.raw_result?.video_url || proofEvidence.ai_evaluation?.video_url) && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: 8 }}>
                    🎬 Full Video Demonstration (Gemini VLM Analyzed):
                  </div>
                  <video
                    src={proofEvidence.raw_result?.video_url || proofEvidence.ai_evaluation?.video_url}
                    controls
                    style={{
                      width: '100%',
                      maxHeight: '340px',
                      borderRadius: 8,
                      background: '#0f172a',
                      border: '1px solid #cbd5e1',
                    }}
                  />
                </div>

                {Array.isArray(proofEvidence.raw_result?.action_timeline || proofEvidence.ai_evaluation?.action_timeline) &&
                  (proofEvidence.raw_result?.action_timeline || proofEvidence.ai_evaluation?.action_timeline).length > 0 && (
                  <div style={{ padding: '12px 14px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
                    <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b', marginBottom: 8 }}>
                      📝 AI Timestamped Action Observations:
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {(proofEvidence.raw_result?.action_timeline || proofEvidence.ai_evaluation?.action_timeline).map((item, idx) => {
                        const isOk = item.status === 'compliant';
                        const isMinor = item.status === 'minor_defect';
                        return (
                          <div
                            key={idx}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 10,
                              padding: '7px 10px',
                              background: '#ffffff',
                              borderRadius: 6,
                              border: `1px solid ${isOk ? '#bbf7d0' : isMinor ? '#fde68a' : '#fecdd3'}`,
                              fontSize: '12.5px',
                            }}
                          >
                            <span
                              className="badge"
                              style={{
                                fontSize: '11px',
                                fontWeight: 700,
                                background: isOk ? '#dcfce7' : isMinor ? '#fef3c7' : '#fee2e2',
                                color: isOk ? '#166534' : isMinor ? '#92400e' : '#991b1b',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {item.timestamp || '--:--'}
                            </span>
                            <span style={{ color: '#334155', lineHeight: 1.45, flex: 1 }}>
                              {item.action_sentence}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Core Visual Evidence: 3 Keyframe Snapshots Across Timeline */}
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#334155', marginBottom: 8 }}>
                {proofEvidence.ai_evaluation?.best_proof_time_sec !== undefined && proofEvidence.ai_evaluation?.best_proof_time_sec !== null
                  ? `🎯 AI-Selected Proof Snapshot (Detected at ${Number(proofEvidence.ai_evaluation.best_proof_time_sec).toFixed(1)}s):`
                  : '📸 Video Demonstration Snapshots:'}
              </div>
              {proofEvidence.ai_evaluation?.keyframe_urls && proofEvidence.ai_evaluation.keyframe_urls.length > 0 ? (
                (() => {
                  const urls = proofEvidence.ai_evaluation.keyframe_urls;
                  const isSingle = urls.length === 1;
                  const isPair = urls.length === 2;

                  return (
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: isSingle
                          ? '1fr'
                          : isPair
                          ? 'repeat(2, minmax(0, 1fr))'
                          : 'repeat(auto-fit, minmax(170px, 1fr))',
                        maxWidth: isSingle ? '380px' : isPair ? '560px' : '100%',
                        margin: isSingle || isPair ? '0 auto' : '0',
                        gap: 12,
                      }}
                    >
                      {urls.map((kf, i) => {
                        const imgUrl = typeof kf === 'string' ? kf : kf?.url;
                        const imgStage = typeof kf === 'string' ? 'Proof Snapshot' : (kf?.stage || 'Proof Snapshot');
                        const imgTime = typeof kf === 'string' ? null : kf?.time;
                        return (
                        <div
                          key={i}
                          style={{
                            textAlign: 'center',
                            background: '#f8fafc',
                            padding: '8px',
                            borderRadius: 8,
                            border: '1px solid #e2e8f0',
                            display: 'flex',
                            flexDirection: 'column',
                          }}
                        >
                          <div
                            style={{
                              width: '100%',
                              aspectRatio: '4 / 3',
                              background: '#0f172a',
                              borderRadius: 6,
                              overflow: 'hidden',
                              border: '1px solid #cbd5e1',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <img
                              src={imgUrl}
                              alt={imgStage}
                              style={{
                                width: '100%',
                                height: '100%',
                                objectFit: 'contain',
                                display: 'block',
                              }}
                            />
                          </div>
                          <span
                            style={{
                              fontSize: '11.5px',
                              color: '#334155',
                              display: 'block',
                              marginTop: 6,
                              fontWeight: 600,
                            }}
                          >
                            {imgStage} {imgTime != null ? `(${imgTime}s)` : ''}
                          </span>
                        </div>
                        );
                      })}
                    </div>
                  );
                })()
              ) : (
                <div style={{ position: 'relative', borderRadius: 8, overflow: 'hidden', background: '#0f172a', maxWidth: 420, margin: '0 auto' }}>
                  <img
                    src={proofEvidence.evidence_url}
                    alt="Proof Frame"
                    style={{ width: '100%', maxHeight: 320, objectFit: 'contain', display: 'block' }}
                  />
                </div>
              )}
            </div>

            {/* Timeline Action Sequence */}
            {proofEvidence.timeline && proofEvidence.timeline.length > 0 && (
              <div style={{ marginTop: 2 }}>
                <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', marginBottom: 6 }}>
                  Detected Actions Along Timeline:
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  {summarizeTimeline(proofEvidence.timeline).map((seg, i) => (
                    <span key={i} className="badge" style={{ background: '#f1f5f9', color: '#0f172a', padding: '4px 8px', fontSize: '11.5px' }}>
                      {seg.start}s - {seg.end}s: <strong>{seg.label}</strong>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}

      {/* Job Match Calculation Details Modal */}
      {showCalcModal && (() => {
        const results = data.assessment_results || [];
        const totalWeight = results.reduce((s, m) => s + (m.weight ?? 1), 0);
        const totalPoints = results.reduce((s, m) => s + Math.round((m.skillcam_score ?? 0) * (m.weight ?? 1) * 10) / 10, 0);
        const calculatedMatch = totalWeight > 0 ? (totalPoints / totalWeight).toFixed(1) : '0.0';
        const finalMatch = calculatedMatch;

        const numeratorTerms = results.map((m) => `(${m.skillcam_score}% × ${m.weight ?? 1})`).join(' + ');
        const denominatorTerms = results.map((m) => `${m.weight ?? 1}`).join(' + ');

        return (
          <Modal
            title="SkillCam Job Match % Calculation Breakdown"
            size="lg"
            onClose={() => setShowCalcModal(false)}
            actions={<Button variant="primary" onClick={() => setShowCalcModal(false)}>Got it</Button>}
          >
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Vertical Math Fraction Card */}
              <div
                style={{
                  padding: '20px 24px',
                  background: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: 12,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: 16,
                }}
              >
                <div style={{ fontSize: '13px', fontWeight: 700, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Weighted Practical Skill Formula
                </div>

                {/* Mathematical Stacked Fraction Display */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 14,
                    flexWrap: 'wrap',
                    padding: '8px 0',
                  }}
                >
                  <span style={{ fontSize: '16px', fontWeight: 700, color: '#1e293b' }}>
                    Job Match % =
                  </span>

                  {/* Fraction 1: Expression with weights */}
                  <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#1e40af', padding: '0 6px', textAlign: 'center' }}>
                      {numeratorTerms || '0'}
                    </div>
                    <div style={{ width: '100%', minWidth: 120, height: '2px', background: '#2563eb', margin: '4px 0' }} />
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#475569', padding: '0 6px', textAlign: 'center' }}>
                      {denominatorTerms || '1'}
                    </div>
                  </div>

                  <span style={{ fontSize: '20px', fontWeight: 700, color: '#64748b' }}>=</span>

                  {/* Fraction 2: Total Sums */}
                  <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div style={{ fontSize: '16px', fontWeight: 800, color: '#1e40af', padding: '0 8px' }}>
                      {totalPoints}
                    </div>
                    <div style={{ width: '100%', minWidth: 60, height: '2px', background: '#2563eb', margin: '4px 0' }} />
                    <div style={{ fontSize: '16px', fontWeight: 800, color: '#475569', padding: '0 8px' }}>
                      {totalWeight}
                    </div>
                  </div>

                  <span style={{ fontSize: '20px', fontWeight: 700, color: '#64748b' }}>=</span>

                  {/* Final Output Badge */}
                  <div
                    style={{
                      padding: '8px 18px',
                      background: 'linear-gradient(135deg, #2563eb, #1d4ed8)',
                      color: '#ffffff',
                      borderRadius: 8,
                      fontSize: '24px',
                      fontWeight: 800,
                      boxShadow: '0 3px 8px rgba(37, 99, 235, 0.35)',
                    }}
                  >
                    {finalMatch}%
                  </div>
                </div>

                <div style={{ fontSize: '12px', color: '#64748b', textAlign: 'center', maxWidth: 520, lineHeight: 1.5 }}>
                  ℹ <strong>Formula Explanation:</strong> Each assessment module&apos;s score is multiplied by its assigned module weight, summed together ({totalPoints} pts), and divided by total weights ({totalWeight}) to compute the candidate&apos;s exact practical Job Match %.
                </div>
              </div>

              {/* Detailed Module Breakdown Table */}
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                Module-by-Module Contribution Table:
              </div>

              <div style={{ border: '1px solid #e2e8f0', borderRadius: 8, overflow: 'hidden' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', textAlign: 'left', borderBottom: '1px solid #cbd5e1' }}>
                      <th style={{ padding: '10px 12px' }}>Assessment Module</th>
                      <th style={{ padding: '10px 12px', textAlign: 'center' }}>Candidate Score</th>
                      <th style={{ padding: '10px 12px', textAlign: 'center' }}>Weight (×)</th>
                      <th style={{ padding: '10px 12px', textAlign: 'center' }}>Weighted Points</th>
                      <th style={{ padding: '10px 12px', textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {results.map((m) => {
                      const w = m.weight ?? 1;
                      const s = m.skillcam_score ?? 0;
                      const pts = Math.round(s * w * 10) / 10;
                      return (
                        <tr key={m.id || m.assessment_module_id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                          <td style={{ padding: '10px 12px', fontWeight: 600 }}>
                            {m.module_name}
                            {m.is_required && (
                              <span style={{ fontSize: '11px', color: '#dc2626', fontWeight: 600, marginLeft: 6 }}>
                                [Required]
                              </span>
                            )}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: m.passed ? '#16a34a' : '#dc2626' }}>
                            {s}%
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 600, color: '#475569' }}>
                            {w}
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'center', fontWeight: 700, color: '#1e40af' }}>
                            {pts} pts
                          </td>
                          <td style={{ padding: '10px 12px', textAlign: 'center' }}>
                            <span
                              style={{
                                padding: '2px 8px',
                                borderRadius: 4,
                                fontSize: '11px',
                                fontWeight: 700,
                                background: m.passed ? '#f0fdf4' : '#fef2f2',
                                color: m.passed ? '#16a34a' : '#dc2626',
                              }}
                            >
                              {m.passed ? 'PASSED' : 'FAILED'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr style={{ background: '#f8fafc', borderTop: '2px solid #cbd5e1', fontWeight: 700 }}>
                      <td style={{ padding: '10px 12px', color: '#0f172a' }}>TOTAL SUMMARY</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center' }}>—</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', color: '#0f172a' }}>{totalWeight}</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', color: '#1e40af' }}>{totalPoints} pts</td>
                      <td style={{ padding: '10px 12px', textAlign: 'center', color: '#16a34a', fontWeight: 800 }}>
                        {finalMatch}% Match
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </Modal>
        );
      })()}
    </>
  );
}
