import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import { Alert, Badge, Button, Card, DetailPageShell, Modal, PageHeader, Table } from '../../components/ui';

const loadSkillCamRunner = () => import('../../components/skillcam/SkillCamRunner');
const loadSkillCamVideoRunner = () => import('../../components/skillcam/SkillCamVideoRunner');
const SkillCamRunner = lazy(loadSkillCamRunner);
const SkillCamVideoRunner = lazy(loadSkillCamVideoRunner);
const SKILLCAM_POLICY_VERSION = 'skillcam-ai-v1.0-2026-12-08';

function InfoIconButton({ label, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      style={{ width: 20, height: 20, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', border: '1px solid #cbd5e1', background: '#fff', color: '#2563eb', padding: 0, cursor: 'pointer', fontSize: 12, fontWeight: 700, lineHeight: 1, flexShrink: 0 }}
    >
      i
    </button>
  );
}

export default function AssessmentPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [notice, setNotice] = useState('');
  const [openResultInfo, setOpenResultInfo] = useState(null);
  const processingModuleIdsRef = useRef(new Set());
  const [submitError, setSubmitError] = useState('');
  const [active, setActive] = useState(null);
  const [confirmModule, setConfirmModule] = useState(null);
  const [policyModule, setPolicyModule] = useState(null);
  const [confirmWithdraw, setConfirmWithdraw] = useState(false);
  const [withdrawModule, setWithdrawModule] = useState(null);
  const [confirmFinalSubmit, setConfirmFinalSubmit] = useState(false);
  const [consentChecked, setConsentChecked] = useState(false);
  const [consentError, setConsentError] = useState('');
  const [consentBusy, setConsentBusy] = useState(false);
  const [withdrawBusy, setWithdrawBusy] = useState(false);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(''), 8000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const {
    data,
    isLoading: loading,
    error: queryError,
    refetch: load,
  } = useQuery({
    queryKey: ['student-application-assessment', id],
    queryFn: async () => {
      const res = await client.get(`/student/applications/${id}/assessment`);
      return res.data.data;
    },
    refetchInterval: (query) => {
      const modules = query.state.data?.modules;
      const hasProcessing = modules?.some(
        (m) => m.result?.vlm_status === 'processing' || m.result?.raw_result?.vlm_status === 'processing'
      );
      return hasProcessing ? 2500 : false;
    },
  });

  useEffect(() => {
    const modules = data?.modules;
    if (!Array.isArray(modules)) return;

    const currentProcessing = new Set();
    let completedModule = null;

    for (const m of modules) {
      const vlmStatus = m.result?.vlm_status ?? m.result?.raw_result?.vlm_status;
      if (vlmStatus === 'processing') {
        currentProcessing.add(m.id);
      } else if (processingModuleIdsRef.current.has(m.id) && m.result) {
        completedModule = m;
      }
    }

    processingModuleIdsRef.current = currentProcessing;

    if (completedModule) {
      const res = completedModule.result;
      const vlmStatus = res?.vlm_status ?? res?.raw_result?.vlm_status;
      if (vlmStatus === 'pending_review') {
        setNotice(
          `AI scoring for "${completedModule.title}" could not be completed. Your demonstration is pending manual company review.`
        );
      } else {
        const latestScore = res?.latest_score ?? res?.skillcam_score;
        const bestScore = res?.best_score ?? res?.skillcam_score;
        const isBestPolicy = completedModule.result_policy === 'best';
        const attemptCount = res?.attempt_count ?? 1;

        if (isBestPolicy && attemptCount > 1) {
          if (res?.is_new_best) {
            setNotice(
              `AI scoring complete for "${completedModule.title}": You scored ${latestScore}% \u2014 New Best Score!`
            );
          } else {
            setNotice(
              `AI scoring complete for "${completedModule.title}": You scored ${latestScore}% (Best Score remains ${bestScore}%).`
            );
          }
        } else {
          setNotice(
            `AI scoring complete for "${completedModule.title}": You scored ${latestScore}% (${res?.passed ? 'Passed' : 'Not passed'}).`
          );
        }
      }
    }
  }, [data?.modules]);

  const finalSubmitMutation = useMutation({
    mutationFn: async () => (await client.post(`/student/applications/${id}/assessments/submit`)).data,
    onSuccess: (res) => {
      setConfirmFinalSubmit(false);
      setSubmitError('');
      setNotice(res.message || 'Assessment submitted to employer. Your scores are now locked.');
      queryClient.invalidateQueries({ queryKey: ['student-application-assessment', id] });
      queryClient.invalidateQueries({ queryKey: ['student-application', id] });
    },
    onError: (err) => {
      setConfirmFinalSubmit(false);
      setSubmitError(parseApiError(err).message);
    },
  });

  const error = submitError || (queryError ? parseApiError(queryError).message : '');

  const recordConsentAndContinue = async () => {
    if (!consentChecked || !policyModule || consentBusy) return;
    setConsentBusy(true);
    setConsentError('');
    try {
      const response = await client.post(`/student/applications/${id}/skillcam-consent`, { policy_version: SKILLCAM_POLICY_VERSION });
      const m = policyModule;
      queryClient.setQueryData(['student-application-assessment', id], (current) => ({
        ...current,
        skillcam_consent_at: response.data.data.skillcam_consent_at,
        skillcam_consent_version: response.data.data.skillcam_consent_version,
      }));
      queryClient.setQueriesData({ queryKey: ['student-application-assessment'] }, (current) => current ? ({
        ...current,
        skillcam_consent_at: response.data.data.skillcam_consent_at,
        skillcam_consent_version: response.data.data.skillcam_consent_version,
      }) : current);
      setPolicyModule(null);
      setConfirmModule(m);
    } catch (err) {
      setConsentError(parseApiError(err).message || 'We could not save your consent. Please try again.');
    } finally {
      setConsentBusy(false);
    }
  };

  const withdrawApplication = async () => {
    if (withdrawBusy) return;
    setWithdrawBusy(true);
    setConsentError('');
    try {
      await client.patch(`/student/applications/${id}/withdraw`);
      await queryClient.invalidateQueries({ queryKey: ['/student/applications'] });
      await queryClient.invalidateQueries({ queryKey: ['student-application', String(id)] });
      await queryClient.invalidateQueries({ queryKey: ['student-application-assessment', id] });
      navigate('/student/applications', { replace: true });
    } catch (err) {
      setConsentError(parseApiError(err).message || 'We could not withdraw this application. Please try again.');
    } finally {
      setWithdrawBusy(false);
    }
  };

  const requestWithdraw = () => {
    setWithdrawModule(policyModule);
    setPolicyModule(null);
    setConfirmWithdraw(true);
    setConsentError('');
  };

  const cancelWithdrawConfirmation = () => {
    setConfirmWithdraw(false);
    setPolicyModule(withdrawModule);
  };

  const startAssessment = () => {
    if (!confirmModule) return;
    setActive(confirmModule);
    setConfirmModule(null);
  };

  const handleCompleted = (payload) => {
    const r = payload.result;
    const isVlmProcessing =
      r?.vlm_status === 'processing' ||
      r?.raw_result?.vlm_status === 'processing';
    const isPendingManualReview =
      r?.vlm_status === 'pending_review' ||
      r?.raw_result?.vlm_status === 'pending_review';

    if (isPendingManualReview) {
      setNotice(
        'Video uploaded, but Gemini could not score it. Your demonstration is pending manual company review.' +
          (payload.assessment_complete
            ? ' All required modules are submitted.'
            : ' Complete all required modules to finish your assessment.')
      );
    } else if (isVlmProcessing) {
      setNotice(
        'Video demonstration uploaded! Gemini Video AI is analyzing your recording \u2014 your score will appear automatically in a few seconds.' +
          (payload.assessment_complete
            ? ' All required modules are submitted.'
            : ' Complete all required modules to finish your assessment.')
      );
    } else {
      setNotice(
        `Assessment submitted! Initial physical demonstration score: ${r.skillcam_score}% (${r.passed ? 'Passed' : 'Not passed'}).` +
          (payload.assessment_complete
            ? ' All required modules are completed.'
            : ' Complete all required modules to finish your assessment.')
      );
    }
    setActive(null);
    load();
  };

  if (loading || queryError || !data) return <DetailPageShell isLoading={loading} isError={Boolean(queryError) || (!loading && !data)} error={(queryError ? parseApiError(queryError).message : '') || 'Assessment not found.'} onRetry={load} />;

  const closed = Boolean(data.assessments_locked) || ['interviewing', 'hired', 'rejected', 'withdrawn'].includes(data.application_status);
  const isSubmitted = Boolean(data.assessments_submitted_at);
  const canFinalSubmit = Boolean(data.assessment_complete) && !closed && !isSubmitted;

  if (active) {
    return (
      <>
        <PageHeader
          title={`SkillCam Assessment: ${active.name}`}
          action={<Button onClick={() => setActive(null)}>Cancel & Back</Button>}
        />
        <Suspense fallback={<Card><p>Loading assessment module...</p></Card>}>
          {active.evaluation_engine === 'video_vlm' ? (
            <SkillCamVideoRunner
              key={active.id}
              applicationId={data.application_id}
              assessment={active}
              onCompleted={handleCompleted}
              onCancel={() => setActive(null)}
            />
          ) : (
            <SkillCamRunner
              key={active.id}
              applicationId={data.application_id}
              assessment={active}
              framePassConfidence={data.frame_pass_confidence}
              onCompleted={handleCompleted}
              onCancel={() => setActive(null)}
            />
          )}
        </Suspense>
      </>
    );
  }

  const toggleInfoPopover = (event, details) => {
    event.stopPropagation();
    if (openResultInfo?.id === details.id && openResultInfo?.kind === details.kind) {
      setOpenResultInfo(null);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const width = details.kind === 'review' ? 320 : 290;
    const estimatedHeight = details.kind === 'review' ? 230 : 190;
    const left = Math.max(12, Math.min(window.innerWidth - width - 12, rect.right - width));
    const top = rect.top > estimatedHeight + 20
      ? rect.top - estimatedHeight - 10
      : Math.min(window.innerHeight - estimatedHeight - 12, rect.bottom + 10);
    setOpenResultInfo({ ...details, position: { top: Math.max(12, top), left } });
  };

  const columns = [
    {
      key: 'name',
      header: 'Module',
      width: '24%',
      render: (r) => (
        <div style={{ padding: '6px 0' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <strong style={{ fontSize: '13.5px', color: '#0f172a' }}>{r.name}</strong>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: r.is_required ? '#dc2626' : '#64748b',
                whiteSpace: 'nowrap',
              }}
            >
              {r.is_required ? 'Required' : 'Optional'}
            </span>
          </div>
          <span
            style={{
              display: 'inline-block',
              marginTop: 4,
              fontSize: '11px',
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: 999,
              whiteSpace: 'nowrap',
              background: r.evaluation_engine === 'video_vlm' ? '#f5f3ff' : '#eff6ff',
              color: r.evaluation_engine === 'video_vlm' ? '#6d28d9' : '#1d4ed8',
            }}
          >
            {r.evaluation_engine === 'video_vlm' ? 'Video Criteria' : 'Trained Vision'}
          </span>
        </div>
      ),
    },
    {
      key: 'instruction',
      header: 'Task',
      width: '28%',
      render: (r) => <span style={{ fontSize: '13px', color: '#334155', lineHeight: 1.45 }}>{r.instruction}</span>,
    },
    {
      key: 'duration_seconds',
      header: 'Max Duration',
      width: '10%',
      render: (r) => <span style={{ whiteSpace: 'nowrap' }}>{r.duration_seconds}s</span>,
    },
    {
      key: 'pass_threshold',
      header: 'Pass Benchmark',
      width: '11%',
      render: (r) => <span style={{ whiteSpace: 'nowrap' }}>{r.pass_threshold}%</span>,
    },
    {
      key: 'attempt_policy',
      header: 'Attempt Rule',
      render: (r) => {
        const isSingle = (r.attempt_limit ?? 'one') === 'one';
        const isBest = r.result_policy === 'best';
        return (
          <span
            style={{
              fontSize: '11.5px',
              padding: '3px 8px',
              borderRadius: 4,
              whiteSpace: 'nowrap',
              display: 'inline-block',
              background: isSingle ? '#f1f5f9' : isBest ? '#dcfce7' : '#fef3c7',
              color: isSingle ? '#475569' : isBest ? '#15803d' : '#b45309',
              fontWeight: 700,
              border: `1px solid ${isSingle ? '#cbd5e1' : isBest ? '#86efac' : '#fde68a'}`,
            }}
          >
            {isSingle ? '1 Attempt Only' : isBest ? 'Retakes (Best Score)' : 'Retakes (Last Score)'}
          </span>
        );
      },
    },
    {
      key: 'result',
      header: 'Result',
      render: (r) => {
        if (!r.result) {
          return <Badge status="not_done" />;
        }
        if (r.result.vlm_status === 'pending_review') {
          return (
            <div style={{ width: '100%', minWidth: 150, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 20px', alignItems: 'center', gap: 8 }}>
              <span className="badge whitespace-nowrap" style={{ justifySelf: 'start', background: '#fffbeb', color: '#b45309', border: '1px solid #fcd34d', whiteSpace: 'nowrap' }}>
                Pending Review
              </span>
              <InfoIconButton
                label="Why is this pending review?"
                onClick={(event) => toggleInfoPopover(event, { id: r.id, kind: 'review', title: r.name, canRetake: (r.attempt_limit ?? 'one') !== 'one' && !closed })}
              />
            </div>
          );
        }
        if (r.result.vlm_status === 'processing') {
          return <Badge status="pending" />;
        }

        const isBestPolicy = r.result_policy === 'best';
        const attemptCount = r.result.attempt_count ?? 1;
        const bestScore = r.result.best_score ?? r.result.skillcam_score;
        const latestScore = r.result.latest_score ?? r.result.skillcam_score;

        return (
          <div style={{ width: '100%', minWidth: 150, display: 'grid', gridTemplateColumns: isBestPolicy ? 'minmax(0, 1fr) 20px' : 'minmax(0, 1fr)', alignItems: 'center', gap: 8 }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, whiteSpace: 'nowrap' }}>
              <Badge status={r.result.passed ? 'passed' : 'failed'} />
              <span className="font-bold text-slate-900">{r.result.skillcam_score}%</span>
            </span>
            {isBestPolicy && (
              <InfoIconButton
                label="View best score details"
                onClick={(event) => toggleInfoPopover(event, {
                  id: r.id,
                  kind: 'score',
                  title: r.name,
                  rule: isBestPolicy ? 'Best Score' : 'Last Score',
                  bestScore,
                  latestScore,
                  attemptCount,
                  isNewBest: Boolean(r.result.is_new_best),
                })}
              />
            )}
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => {
        const singleAttempt = (r.attempt_limit ?? 'one') === 'one';
        const disabled = closed || (singleAttempt && Boolean(r.result));

        return (
          <Button
            size="sm"
            variant={disabled ? 'default' : 'primary'}
            disabled={disabled}
            onClick={() => {
              const preload = r.evaluation_engine === 'video_vlm'
                ? loadSkillCamVideoRunner
                : loadSkillCamRunner;
              void preload().catch((err) => {
                console.error('Failed to preload the SkillCam assessment runner', err);
              });
              if (r.evaluation_engine !== 'video_vlm' && r.ai_model?.model_url && r.ai_model?.metadata_url) {
                void import('../../utils/skillcam')
                  .then(({ loadSkillCamModel }) => loadSkillCamModel(r.ai_model.model_url, r.ai_model.metadata_url))
                  .catch((err) => {
                    console.warn('SkillCam model preload failed; it will load when the assessment opens.', err);
                  });
              }
      const hasCurrentConsent = data.skillcam_consent_version === SKILLCAM_POLICY_VERSION && Boolean(data.skillcam_consent_at);
              setConsentChecked(false);
              setConsentError('');
              if (hasCurrentConsent) setConfirmModule(r);
              else setPolicyModule(r);
            }}
          >
            {closed && !r.result ? 'Closed' : singleAttempt && r.result ? 'Completed' : r.result ? 'Retake' : 'Start'}
          </Button>
        );
      },
    },
  ];

  return (
    <>
      <PageHeader
        title="SkillCam Assessment"
        breadcrumbs={[
          { label: 'My Applications', to: '/student/applications' },
          { label: 'Application Details', to: `/student/applications/${data.application_id}` },
          { label: 'SkillCam Assessment' },
        ]}
      />
      <Alert type="success">{notice}</Alert>
      <Alert>{error}</Alert>
      {closed && !isSubmitted && (
        <Alert>
          {data.closing_date_passed
            ? `Assessments are closed because this job's closing date (${formatDate(data.closing_date)}) has passed.`
            : `The assessment is closed because this application is ${data.application_status}.`}
        </Alert>
      )}

      {isSubmitted && (
        <Card
          style={{
            marginBottom: 16,
            background: '#f0fdf4',
            border: '1px solid #bbf7d0',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <div>
              <strong style={{ color: '#166534', fontSize: 14.5 }}>
                &#10003; Assessment Submitted &amp; Locked
              </strong>
              <div style={{ fontSize: 13, color: '#15803d', marginTop: 2 }}>
                Your final SkillCam scores have been sent to the employer. Retakes are now locked.
              </div>
            </div>
            <Badge status="completed" />
          </div>
        </Card>
      )}

      {canFinalSubmit && (
        <Card
          style={{
            marginBottom: 16,
            background: '#eff6ff',
            border: '1px solid #93c5fd',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div style={{ flex: '1 1 280px' }}>
              <strong style={{ color: '#1e3a8a', fontSize: 14.5 }}>
                Ready to Submit Your Final Assessment?
              </strong>
              <div style={{ fontSize: 13, color: '#1e40af', marginTop: 3, lineHeight: 1.5 }}>
                All required modules are complete. You can still retake eligible modules to improve your score, or submit now to lock your final results and notify the employer.
              </div>
            </div>
            <Button
              variant="primary"
              onClick={() => setConfirmFinalSubmit(true)}
              disabled={finalSubmitMutation.isPending}
              style={{ flexShrink: 0 }}
            >
              {finalSubmitMutation.isPending ? 'Submitting...' : 'Submit Final Assessment'}
            </Button>
          </div>
        </Card>
      )}

      <Card title="Before you start">
        <ul style={{ margin: 0, paddingLeft: 20 }}>
          <li>Allow camera access when your browser asks.</li>
          <li>Use a well-lit place and keep the camera steady.</li>
          <li>Stay inside the frame and complete the practical skill. (You can submit early once finished).</li>
          <li>Check each module&apos;s attempt rule and passing score below before starting.</li>
          {data.closing_date && (
            <li>Job closing date: <strong>{formatDate(data.closing_date)}</strong> (assessments close automatically after this date).</li>
          )}
        </ul>
        <p style={{ marginTop: 10, marginBottom: 0 }}>
          Assessment status:{' '}
          {isSubmitted ? (
            <Badge status="completed" />
          ) : data.assessment_complete ? (
            <span className="badge badge-blue">Ready to Submit</span>
          ) : (
            <Badge status="pending" />
          )}
        </p>
      </Card>

      <div style={{ height: 16 }} />

      <Card>
        <Table minWidth={780} columns={columns} rows={data.modules} emptyText="This job has no SkillCam assessment." />
      </Card>

      {/* Confirmation modal for Final Assessment Submit */}
      {confirmFinalSubmit && (
        <Modal
          title="Submit Final Assessment to Employer?"
          busy={finalSubmitMutation.isPending}
          onClose={() => setConfirmFinalSubmit(false)}
          actions={
            <>
              <Button variant="primary" onClick={() => finalSubmitMutation.mutate()} disabled={finalSubmitMutation.isPending}>
                {finalSubmitMutation.isPending ? 'Submitting...' : 'Confirm & Lock Scores'}
              </Button>
            </>
          }
        >
          <p style={{ margin: '0 0 10px', fontSize: 14, color: '#334155', lineHeight: 1.55 }}>
            Once submitted, your SkillCam scores will be <strong>permanently locked</strong> and the employer will be notified to review your application.
          </p>
          <p style={{ margin: 0, fontSize: 13, color: '#64748b' }}>
            You will no longer be able to retake any module for this application.
          </p>
        </Modal>
      )}

      {/* Ask for SkillCam video consent once per application and policy version */}
      {policyModule && (
        <Modal
          title="Privacy & AI Assessment Consent"
          onClose={() => setPolicyModule(null)}
          actions={
            <>
              <Button variant="danger" onClick={requestWithdraw} disabled={withdrawBusy || consentBusy}>
                Withdraw Application
              </Button>
              <Button onClick={() => setPolicyModule(null)} disabled={consentBusy}>Back</Button>
              <Button variant="primary" onClick={recordConsentAndContinue} disabled={!consentChecked || consentBusy || withdrawBusy}>
                {consentBusy ? 'Saving...' : 'Agree & Continue'}
              </Button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ padding: '12px 14px', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: 8, color: '#1e3a8a', fontSize: 13, lineHeight: 1.55 }}>
              <strong>Privacy &amp; AI Assessment Notice</strong>
              <ul style={{ margin: '7px 0 0', paddingLeft: 19 }}>
                <li>Your video and selected frames will be uploaded for this practical assessment. Depending on the assessment configuration, video or frames may be processed by Google Gemini and other service providers acting for Talentry.</li>
                <li>AI scores and confidence values are advisory only. The hiring company reviews your application and makes the final hiring decision.</li>
                <li>Your camera starts only after you agree and continue to the assessment. If you do not agree, you may withdraw this application or apply for another job without a SkillCam requirement.</li>
              </ul>
            </div>
            <details style={{ fontSize: 12.5, color: '#475569', lineHeight: 1.55 }}>
              <summary style={{ cursor: 'pointer', color: '#1d4ed8', fontWeight: 600 }}>Read the full policy summary</summary>
              <div style={{ padding: '8px 4px 0' }}>
                <p>Talentry uses your application details, assessment recording, selected frames, and assessment outputs to operate the assessment and let the hiring company review your application. Video is uploaded to Talentry and may be processed by Google Gemini, depending on the assessment configuration.</p>
                <p>AI results can be inaccurate or incomplete and are not a hiring decision. The hiring company is responsible for human review and the final decision.</p>
                <p>If you do not agree, withdraw this application while it is still under review. Talentry currently does not promise another assessment method; you can apply for another job without a SkillCam requirement. Withdrawing consent later stops future processing that relies on it where feasible, but does not undo prior processing.</p>
                <p>Talentry retains recordings and results for as long as needed for assessment, recruitment review, service operation, credential verification, and applicable legal obligations. You may request access, correction, consent withdrawal, or deletion through Talentry&apos;s published privacy contact details.</p>
              </div>
            </details>
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 13, lineHeight: 1.5, color: '#334155', cursor: 'pointer' }}>
              <input type="checkbox" checked={consentChecked} onChange={(event) => setConsentChecked(event.target.checked)} style={{ marginTop: 3, flexShrink: 0 }} />
              <span>I have read the Privacy &amp; AI Assessment Policy and agree to the processing of my assessment video and selected frames as described above.</span>
            </label>
            {consentError && <Alert variant="error">{consentError}</Alert>}
          </div>
        </Modal>
      )}

      {/* Assessment instructions shown each time; privacy consent is handled separately above. */}
      {confirmModule && (
        <Modal
          title={`Review before you start: ${confirmModule.name}`}
          onClose={() => setConfirmModule(null)}
          actions={
            <>
              <Button onClick={() => setConfirmModule(null)} disabled={withdrawBusy}>Back</Button>
              <Button variant="primary" onClick={startAssessment} disabled={withdrawBusy}>
                Open Camera
              </Button>
            </>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ padding: '12px 16px', background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>TASK INSTRUCTION:</div>
              <div style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginTop: 4 }}>
                {confirmModule.instruction}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
              <div style={{ padding: '10px', background: '#f1f5f9', borderRadius: 6 }}>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Time Limit</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{confirmModule.duration_seconds}s</div>
                <div style={{ fontSize: '10.5px', color: '#64748b' }}>Early finish allowed</div>
              </div>
              <div style={{ padding: '10px', background: '#f1f5f9', borderRadius: 6 }}>
                <div style={{ fontSize: '11px', color: '#64748b' }}>Pass Benchmark</div>
                <div style={{ fontSize: '15px', fontWeight: 700, color: '#16a34a' }}>{confirmModule.pass_threshold}%</div>
                <div style={{ fontSize: '10.5px', color: '#64748b' }}>Of target frames</div>
              </div>
            </div>

            {/* Prominently Highlighted Score & Attempt Policy */}
            <div
              style={{
                padding: '12px 16px',
                borderRadius: 8,
                background: (confirmModule.attempt_limit ?? 'one') === 'one'
                  ? '#f8fafc'
                  : confirmModule.result_policy === 'best'
                  ? '#f0fdf4'
                  : '#fffbeb',
                border: `1.5px solid ${(confirmModule.attempt_limit ?? 'one') === 'one'
                  ? '#cbd5e1'
                  : confirmModule.result_policy === 'best'
                  ? '#86efac'
                  : '#fde68a'}`,
              }}
            >
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Attempt & Score Policy (Important):
              </div>
              {(confirmModule.attempt_limit ?? 'one') === 'one' ? (
                <div style={{ marginTop: 6 }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 10px',
                      borderRadius: 4,
                      background: '#e2e8f0',
                      color: '#334155',
                      fontWeight: 800,
                      fontSize: '13px',
                    }}
                  >
                    1 Single Attempt Only
                  </span>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4 }}>
                    Once submitted, your result cannot be retaken. Make sure you are fully ready.
                  </div>
                </div>
              ) : confirmModule.result_policy === 'best' ? (
                <div style={{ marginTop: 6 }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 12px',
                      borderRadius: 4,
                      background: '#16a34a',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '13.5px',
                      boxShadow: '0 2px 4px rgba(22, 163, 74, 0.25)',
                    }}
                  >
                    Retakes Keep Best Score
                  </span>
                  <div style={{ fontSize: '12px', color: '#15803d', marginTop: 4, fontWeight: 600 }}>
                    You can practice and retake freely. The system will ALWAYS keep your highest passing score!
                  </div>
                </div>
              ) : (
                <div style={{ marginTop: 6 }}>
                  <span
                    style={{
                      display: 'inline-block',
                      padding: '4px 12px',
                      borderRadius: 4,
                      background: '#d97706',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '13.5px',
                      boxShadow: '0 2px 4px rgba(217, 119, 6, 0.25)',
                    }}
                  >
                    Retakes Use Last Attempt Score
                  </span>
                  <div style={{ fontSize: '12px', color: '#b45309', marginTop: 4, fontWeight: 600 }}>
                    Notice: Each new attempt will overwrite your previous score with your newest result.
                  </div>
                </div>
              )}
            </div>

            <div style={{ fontSize: '12.5px', color: '#475569', lineHeight: 1.5 }}>
              Once you click <strong>&quot;Open Camera&quot;</strong>, the camera will initialize and display a 3-second countdown before recording. Ensure good lighting and stand clearly within the camera frame.
            </div>
          </div>
        </Modal>
      )}

      {confirmWithdraw && (
        <Modal
          title="Confirm Application Withdrawal"
          onClose={cancelWithdrawConfirmation}
          actions={
            <>
              <Button onClick={cancelWithdrawConfirmation} disabled={withdrawBusy}>Keep Application</Button>
              <Button variant="danger" onClick={withdrawApplication} disabled={withdrawBusy}>
                {withdrawBusy ? 'Withdrawing...' : 'Confirm Withdrawal'}
              </Button>
            </>
          }
        >
          <p style={{ margin: '0 0 10px', color: '#334155', lineHeight: 1.55 }}>
            Withdraw this application? The company will be notified and the application will be marked as withdrawn.
          </p>
          <p style={{ margin: 0, color: '#64748b', fontSize: 13, lineHeight: 1.5 }}>
            You can apply again later. If the role requires SkillCam, you will be asked for video-processing consent again before starting an assessment.
          </p>
          {consentError && <Alert variant="error" style={{ marginTop: 12 }}>{consentError}</Alert>}
        </Modal>
      )}
      {openResultInfo && createPortal(
        <>
          <div aria-hidden="true" onMouseDown={() => setOpenResultInfo(null)} style={{ position: 'fixed', inset: 0, zIndex: 1090, background: 'transparent' }} />
          <div
            role="dialog"
            aria-label={openResultInfo.kind === 'review' ? 'Pending review information' : 'Score details'}
            onMouseDown={(event) => event.stopPropagation()}
            style={{ position: 'fixed', zIndex: 1091, top: openResultInfo.position.top, left: openResultInfo.position.left, width: openResultInfo.kind === 'review' ? 320 : 290, maxWidth: 'calc(100vw - 24px)', maxHeight: '70vh', overflowY: 'auto', padding: 16, border: '1px solid #cbd5e1', borderRadius: 10, background: '#fff', boxShadow: '0 12px 30px rgba(15,23,42,.18)', color: '#334155', textAlign: 'left' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, alignItems: 'center', marginBottom: 10 }}>
              <strong style={{ color: '#0f172a', fontSize: 14 }}>{openResultInfo.kind === 'review' ? 'About this review' : openResultInfo.title || 'Attempt Details'}</strong>
              <button type="button" aria-label="Close information" onClick={() => setOpenResultInfo(null)} style={{ border: 0, background: 'transparent', color: '#64748b', cursor: 'pointer', fontSize: 18, lineHeight: 1 }}>×</button>
            </div>
            {openResultInfo.kind === 'review' ? (
              <>
                <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5 }}>The video was saved, but the AI could not produce a reliable score this time. The company can review this attempt manually.</p>
                <div style={{ marginTop: 10, padding: '9px 10px', borderRadius: 7, background: '#eff6ff', color: '#1e40af', fontSize: 12.5, lineHeight: 1.45 }}>
                  {openResultInfo.canRetake
                    ? 'You can try this assessment again using Retake. If AI scoring succeeds, the attempt rule shown in the table determines which score is kept.'
                    : 'If another attempt is available, you can try again. Otherwise, the company will review this attempt.'}
                </div>
              </>
            ) : (
              <>
                <div style={{ padding: '9px 10px', borderRadius: 7, background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: 12.5, lineHeight: 1.45 }}>
                  <strong>Scoring rule:</strong> {openResultInfo.rule}. {openResultInfo.rule === 'Best Score' ? 'Your highest score across attempts is kept.' : 'Your most recent score is used.'}
                </div>
                <div style={{ display: 'grid', gap: 7, marginTop: 10, fontSize: 13 }}>
                  {openResultInfo.rule === 'Best Score' && <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><span style={{ color: '#64748b' }}>Best score</span><strong>{openResultInfo.bestScore}%</strong></div>}
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}><span style={{ color: '#64748b' }}>Latest attempt</span><strong>{openResultInfo.latestScore}% (#{openResultInfo.attemptCount})</strong></div>
                </div>
                {openResultInfo.isNewBest && <div style={{ marginTop: 10, color: '#15803d', fontSize: 12.5, fontWeight: 600 }}>This attempt set a new best score.</div>}
              </>
            )}
          </div>
        </>,
        document.body,
      )}
    </>
  );
}
