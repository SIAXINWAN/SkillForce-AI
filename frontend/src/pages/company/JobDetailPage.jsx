import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { parseApiError } from '../../utils/apiError';
import { EMPLOYMENT_TYPES, labelOf } from '../../utils/options';
import { formatDate } from '../../utils/format';
import { formatSalaryRange } from '../../utils/salary';
import { companyAssessmentModulesQuery, companyJobQuery } from '../../queries/companyJobs';
import {
  Alert, Badge, Button, Card, DetailPageShell, PageHeader,
} from '../../components/ui';

function DelayedJobDetailLoader() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 180);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      className="creative-loader-inline"
      role="status"
      aria-label="Loading job details"
      aria-live="polite"
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          className="creative-loader-spinner-wrap"
          style={{ width: 42, height: 42, margin: 0, flexShrink: 0 }}
        >
          <div className="creative-loader-ring" style={{ borderWidth: 2 }} />
          <img
            src="/talentry-icon.png"
            alt=""
            className="creative-loader-logo"
            style={{ width: 22, height: 22 }}
          />
        </div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#0f172a' }}>Loading job details</div>
          <div style={{ marginTop: 3, fontSize: 12, color: '#64748b' }}>Please wait a moment.</div>
        </div>
      </div>
    </div>
  );
}

function DetailField({ label, children }) {
  return (
    <div>
      <div style={{ marginBottom: 4, fontSize: 11, fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>
        {label}
      </div>
      <div style={{ fontSize: 14, color: '#0f172a' }}>{children}</div>
    </div>
  );
}

export default function JobDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const listJob = location.state?.job;
  const {
    data: job,
    isLoading,
    isFetching,
    isError,
    error: queryError,
    refetch,
  } = useQuery({
    ...companyJobQuery(id),
    placeholderData: listJob && String(listJob.id) === String(id) ? listJob : undefined,
  });
  const [expandedModuleId, setExpandedModuleId] = useState(null);

  if (isLoading && !job) return <DelayedJobDetailLoader />;
  if (!job) {
    return (
      <DetailPageShell
        isError
        error={isError ? parseApiError(queryError).message : 'Job vacancy not found.'}
        onRetry={refetch}
      />
    );
  }

  const assessmentModules = job.assessment_modules || [];

  return (
    <>
      <PageHeader
        title={(
          <span className="job-detail-title">
            <span>{job.title}</span>
            <Badge status={job.status} />
          </span>
        )}
        breadcrumbs={[
          { label: 'Job Vacancies', to: '/company/jobs' },
          { label: job.title },
        ]}
        action={(
          <div className="job-detail-header-actions">
            <Button onClick={() => {
              void import('./JobFormPage').catch((err) => console.error('Failed to preload the job editor', err));
              void queryClient.prefetchQuery(companyAssessmentModulesQuery());
              navigate(`/company/jobs/${id}/edit`);
            }}>
              Edit Job
            </Button>
            <Button
              variant="primary"
              onClick={() => navigate(`/company/jobs/${id}/applications`)}
            >
              View Applicants ({job.applications_count ?? 0})
            </Button>
          </div>
        )}
      />
      {isError && <Alert>{parseApiError(queryError).message}</Alert>}

      <div className="company-job-detail-grid">
        <div className="company-job-detail-main">
          <Card title="Job Description">
            <section className="job-detail-section">
              <h3>Description</h3>
              <div className="job-detail-copy">
                {job.description || 'No description provided.'}
              </div>
            </section>
            <section className="job-detail-section">
              <h3>Requirements</h3>
              <div className="job-detail-copy">
                {job.requirements || 'No specific requirements provided.'}
              </div>
            </section>
          </Card>

          <Card title="Assessment Modules">
            {assessmentModules.length === 0 ? (
              <div className="empty-state">No SkillCam assessment modules are assigned to this job.</div>
            ) : (
              <div className="job-detail-module-list">
                {assessmentModules.map((module, index) => {
                  const expanded = expandedModuleId === module.id;
                  const sequence = Array.isArray(module.sop_sequence) ? module.sop_sequence : [];
                  const rubrics = Array.isArray(module.scoring_rubrics) ? module.scoring_rubrics : [];
                  const hasScoringDetails = sequence.length > 0 || rubrics.length > 0;
                  const assessmentType = sequence.length > 0
                    ? 'sop_sequence'
                    : (module.assessment_type || 'single_action');
                  const passScore = module.pass_threshold !== null && module.pass_threshold !== undefined
                    ? `${module.pass_threshold}%`
                    : 'Not set';
                  const maxDuration = module.duration_seconds !== null && module.duration_seconds !== undefined
                    ? `${module.duration_seconds} sec`
                    : 'Not set';
                  const attemptPolicy = module.attempt_limit === 'many'
                    ? `Multiple attempts (${module.result_policy || 'last'} result)`
                    : 'One attempt';

                  return (
                    <article className="job-detail-module" key={module.id}>
                      <button
                        type="button"
                        className="job-detail-module-trigger"
                        aria-expanded={expanded}
                        aria-controls={`job-module-details-${module.id}`}
                        onClick={() => setExpandedModuleId(expanded ? null : module.id)}
                      >
                        <span className="job-detail-module-number">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className="job-detail-module-info">
                          <strong>{module.name}</strong>
                          <span className="job-detail-module-meta">
                            <span>Pass score: {passScore}</span>
                            <span>Max duration: {maxDuration}</span>
                            <span>Weight: {module.weight ?? 1}</span>
                            <span>{attemptPolicy}</span>
                          </span>
                        </span>
                        <Badge status={module.is_required ? 'required' : 'optional'} />
                        <span className="job-detail-module-toggle" aria-hidden="true">
                          {expanded ? '-' : '+'}
                        </span>
                      </button>

                      <div
                        className="job-detail-module-content"
                        id={`job-module-details-${module.id}`}
                        hidden={!expanded}
                      >
                        {expanded && (
                          <>
                            {module.description && (
                              <p className="job-detail-module-description">{module.description}</p>
                            )}
                            {assessmentType === 'sop_sequence' && sequence.length > 0 && (
                              <section>
                                <h4>SOP sequence</h4>
                                <ol className="job-detail-sop-list">
                                  {sequence.map((step, stepIndex) => (
                                    <li key={`${module.id}-step-${stepIndex}`}>{step}</li>
                                  ))}
                                </ol>
                              </section>
                            )}
                            {rubrics.length > 0 && (
                              <section className="job-detail-rubric-section">
                                <h4>Scoring standards</h4>
                                <div className="job-detail-rubric-list">
                                  {rubrics.map((rubric, rubricIndex) => (
                                    <div
                                      className="job-detail-rubric"
                                      key={`${module.id}-rubric-${rubricIndex}`}
                                    >
                                      <div className="job-detail-rubric-heading">
                                        <strong>{rubric.title || `Criterion ${rubricIndex + 1}`}</strong>
                                        <span>{rubric.weight !== null && rubric.weight !== undefined
                                          ? `${rubric.weight}%`
                                          : '—'}</span>
                                      </div>
                                      <p>
                                        {rubric.criteria || (rubric.is_standard
                                          ? 'Standard TVET scoring criterion.'
                                          : 'No detailed criterion provided.')}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </section>
                            )}
                            {!hasScoringDetails && (
                              <div className="job-detail-no-rubrics">
                                {isFetching
                                  ? 'Loading scoring details...'
                                  : 'No SOP scoring details configured.'}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <aside className="company-job-detail-sidebar">
          <Card title="Job Overview">
            <div className="job-detail-overview">
              <DetailField label="Location">{job.location || 'Not specified'}</DetailField>
              <DetailField label="Employment type">
                {labelOf(EMPLOYMENT_TYPES, job.employment_type)}
              </DetailField>
              <DetailField label="Salary range">
                {formatSalaryRange(job.salary_min, job.salary_max)}
              </DetailField>
              <DetailField label="Closing date">
                {formatDate(job.closing_date) || 'No closing date'}
              </DetailField>
              <DetailField label="Contract duration">
                {job.employment_type === 'contract' && job.contract_duration
                  ? `${job.contract_duration} months`
                  : 'Not applicable'}
              </DetailField>
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}
