import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { parseApiError } from '../../utils/apiError';
import { formatDateTime } from '../../utils/format';
import { ResumeUpload } from '../../components/resume';
import { Alert, Badge, Button, Card, DetailPageShell, PageHeader, Table } from '../../components/ui';
import { studentApplicationQuery } from '../../queries/navigationQueries';

export default function ApplicationDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const cachedApplication = queryClient.getQueriesData({ queryKey: ['/student/applications'] })
    .map(([, list]) => list?.items?.find((item) => String(item.id) === String(id)))
    .find(Boolean);
  const {
    data: application,
    isLoading: loading,
    error: queryError,
    refetch,
  } = useQuery({
    ...studentApplicationQuery(id),
    placeholderData: location.state?.application || cachedApplication,
  });
  const error = queryError ? parseApiError(queryError).message : '';

  if (loading || queryError || !application) return (
    <DetailPageShell
      isLoading={loading}
      isError={Boolean(queryError) || (!loading && !application)}
      error={error || 'Application not found.'}
      onRetry={refetch}
    />
  );

  const hasAssessmentResults = (application.assessment_results || []).length > 0;
  const requiresAssessment = Boolean(application.job?.has_assessment_modules) || hasAssessmentResults;
  const interview = application.interview;

  const formatInterviewDate = (isoStr) => {
    if (!isoStr) return '';
    try {
      return formatDateTime(isoStr);
    } catch {
      return isoStr;
    }
  };

  return (
    <>
      <PageHeader
        title="Application Details"
        breadcrumbs={[
          { label: 'My Applications', to: '/student/applications' },
          { label: application.job?.title || `Application #${application.id}` },
        ]}
      />
      <Alert>{error}</Alert>

      {/* Prominent Interview Invitation Banner if Interview is Scheduled */}
      {interview && (
        <Card style={{
          marginBottom: 'var(--space-4)',
          background: 'linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)',
          border: '1.5px solid #3b82f6',
          boxShadow: '0 4px 12px rgba(59, 130, 246, 0.1)',
        }}>
          <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'flex-start' }}>
            <div style={{
              width: 44,
              height: 44,
              borderRadius: 10,
              background: '#3b82f6',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '22px',
              flexShrink: 0
            }}>
              📅
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <h3 style={{ margin: 0, color: '#1e3a8a', fontSize: '18px', fontWeight: 700 }}>
                  Interview Scheduled!
                </h3>
                <span style={{
                  padding: '4px 10px',
                  borderRadius: '12px',
                  background: '#2563eb',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 600,
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em'
                }}>
                  Action Required
                </span>
              </div>
              <p style={{ margin: '6px 0 12px 0', color: '#1e40af', fontSize: '14px' }}>
                The employer has reviewed your visual assessment and invited you to an interview.
              </p>

              <div style={{
                background: '#ffffff',
                borderRadius: '8px',
                padding: '12px 16px',
                border: '1px solid #bfdbfe',
                display: 'grid',
                gap: 8,
              }}>
                <div>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                    Date & Time:
                  </span>
                  <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginTop: 2 }}>
                    ⏰ {formatInterviewDate(interview.at)}
                  </div>
                </div>

                {interview.details && (
                  <div>
                    <span style={{ fontSize: '12px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
                      Location & Instructions:
                    </span>
                    <div style={{
                      fontSize: '14px',
                      color: '#334155',
                      marginTop: 2,
                      whiteSpace: 'pre-wrap',
                      background: '#f8fafc',
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1px solid #e2e8f0',
                      wordBreak: 'break-word',
                    }}>
                      {interview.details}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Overview Card */}
      <Card style={{ marginBottom: 'var(--space-4)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 style={{ margin: '0 0 6px 0', fontSize: '20px' }}>{application.job?.title}</h2>
            <div style={{ color: 'var(--color-text-muted)', fontSize: '14px' }}>
              Company: <strong style={{ color: 'var(--color-text)' }}>{application.job?.company_name}</strong>
              {application.job?.employment_type && (
                <>
                  {' • '}
                  <span style={{ textTransform: 'capitalize' }}>
                    {application.job.employment_type === 'contract' && application.job.contract_duration
                      ? `Contract (${application.job.contract_duration} months)`
                      : application.job.employment_type.replace('_', ' ')}
                  </span>
                </>
              )}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
            {application.job_match_percent !== null && (
              <div style={{ textAlign: 'right' }}>
                <div style={{ fontSize: '11px', color: '#64748b', fontWeight: 600, textTransform: 'uppercase' }}>Job Match</div>
                <div style={{
                  fontSize: '20px',
                  fontWeight: 800,
                  color: application.job_match_percent >= 70 ? 'var(--color-success)' : 'var(--color-text)',
                }}>
                  {application.job_match_percent}%
                </div>
              </div>
            )}
            <Badge status={application.status} />
          </div>
        </div>

        <div style={{ marginTop: 'var(--space-3)', padding: '10px 14px', background: '#f8fafc', borderRadius: '6px', border: '1px solid #e2e8f0' }}>
          <strong style={{ fontSize: '13px', color: '#475569' }}>Your Cover Note:</strong>
          <p style={{ margin: '4px 0 0 0', fontSize: '14px', color: '#1e293b' }}>
            {application.cover_note || 'No cover note submitted.'}
          </p>
        </div>

        {requiresAssessment && (
          <div style={{ marginTop: 'var(--space-3)' }}>
            {application.status === 'withdrawn' ? (
              <div style={{ fontSize: '13px', color: '#64748b', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '8px 12px', borderRadius: '6px', display: 'inline-block' }}>
                You withdrew this application. You can apply for other open positions from the Job Board.
              </div>
            ) : application.status === 'rejected' ? (
              hasAssessmentResults ? (
                <Button variant="default" onClick={() => navigate(`/student/applications/${id}/assessment`)}>
                  👁 View Completed Assessment Results
                </Button>
              ) : (
                <div style={{ fontSize: '13px', color: '#991b1b', background: '#fef2f2', border: '1px solid #fecaca', padding: '8px 12px', borderRadius: '6px', display: 'inline-block' }}>
                  🚫 Assessment is closed because this application was not selected.
                </div>
              )
            ) : (
              <Button variant="primary" onClick={() => navigate(`/student/applications/${id}/assessment`)}>
                {hasAssessmentResults ? '🔄 View / Retake Practical Assessment' : '▶ Start Practical Assessment'}
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* Resume Card */}
      <Card style={{ marginBottom: 'var(--space-4)' }}>
        <h3 style={{ margin: '0 0 var(--space-3) 0', fontSize: '16px' }}>Resume / CV</h3>
        <ResumeUpload
          applicationId={application.id}
          resume={application.resume}
          canChange={['pending', 'hold_kiv'].includes(application.status)}
          onChanged={(updated) => queryClient.setQueryData(studentApplicationQuery(id).queryKey, updated)}
        />
      </Card>

      {/* Assessment Results Table or No-Assessment Info */}
      {requiresAssessment ? (
        <Card>
          <h3 style={{ margin: '0 0 var(--space-3) 0', fontSize: '16px' }}>Visual Skill Assessment Results</h3>
          <Table
            columns={[
              { key: 'module_name', header: 'Assessment Module' },
              {
                key: 'assessment_type',
                header: 'Mode',
                render: (row) => (
                  <span className="badge" style={{ fontSize: '11px', background: row.assessment_type === 'sop_sequence' ? '#eff6ff' : '#f1f5f9', color: row.assessment_type === 'sop_sequence' ? '#1d4ed8' : '#334155' }}>
                    {row.assessment_type === 'sop_sequence' ? '🔄 SOP Sequence' : '🎯 Single Action'}
                  </span>
                ),
              },
              {
                key: 'skillcam_score',
                header: 'SkillCam Score',
                render: (row) => row.vlm_status === 'processing'
                  ? <span style={{ color: '#1d4ed8', fontWeight: 600 }}>Processing</span>
                  : row.skillcam_score == null
                    ? <span style={{ color: '#64748b' }}>—</span>
                    : <strong style={{ color: row.passed === true ? 'var(--color-success)' : row.passed === false ? 'var(--color-danger)' : '#334155' }}>
                      {row.skillcam_score}%
                    </strong>,
              },
              {
                key: 'passed',
                header: 'Result',
                render: (row) => row.vlm_status === 'processing'
                  ? <Badge status="pending" />
                  : row.passed == null
                    ? <span style={{ color: '#64748b' }}>Pending</span>
                    : <Badge status={row.passed ? 'passed' : 'failed'} />,
              },
            ]}
            rows={application.assessment_results || []}
            emptyText="No assessments completed yet. Click 'Start Practical Assessment' above to begin."
          />
        </Card>
      ) : (
        <Card>
          <h3 style={{ margin: '0 0 var(--space-2) 0', fontSize: '16px' }}>Visual Skill Assessment</h3>
          <div style={{
            padding: '14px 16px',
            background: '#f8fafc',
            borderRadius: '8px',
            border: '1px solid #e2e8f0',
            color: '#475569',
            fontSize: '14px',
            lineHeight: 1.5,
          }}>
            ℹ️ <strong>No Practical Skill Assessment Required</strong>
            <div style={{ marginTop: 4, color: '#64748b', fontSize: '13px' }}>
              The employer has not set any video assessment requirements for this position. Your application is evaluated directly through your candidate profile, qualifications, and cover note.
            </div>
          </div>
        </Card>
      )}
    </>
  );
}
