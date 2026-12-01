import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { EMPLOYMENT_TYPES, labelOf } from '../../utils/options';
import { formatDate } from '../../utils/format';
import { formatSalaryRange } from '../../utils/salary';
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
  const listJob = location.state?.job;
  const { data: job, isLoading, isError, error: queryError, refetch } = useQuery({
    queryKey: ['company-job', id],
    queryFn: async () => (await client.get(`/company/jobs/${id}`)).data.data,
    placeholderData: listJob && String(listJob.id) === String(id) ? listJob : undefined,
  });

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
        title={job.title}
        breadcrumbs={[
          { label: 'Job Vacancies', to: '/company/jobs' },
          { label: job.title },
        ]}
        action={(
          <Button variant="primary" onClick={() => navigate(`/company/jobs/${id}/edit`)}>
            Edit Job
          </Button>
        )}
      />
      {isError && <Alert>{parseApiError(queryError).message}</Alert>}

      <Card title="Job Overview">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
          <Badge status={job.status} />
          {job.applications_count !== undefined && (
            <span style={{ fontSize: 12, color: '#64748b' }}>
              {job.applications_count} applicants
            </span>
          )}
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '18px 24px' }}>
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
          {job.employment_type === 'contract' && (
            <DetailField label="Contract duration">
              {job.contract_duration ? `${job.contract_duration} months` : 'Not specified'}
            </DetailField>
          )}
        </div>
      </Card>

      <Card title="Description">
        <div style={{ color: '#334155', fontSize: 14, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
          {job.description || 'No description provided.'}
        </div>
      </Card>

      <Card title="Requirements">
        <div style={{ color: '#334155', fontSize: 14, lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
          {job.requirements || 'No specific requirements provided.'}
        </div>
      </Card>

      <Card title="Assessment Modules">
        {assessmentModules.length === 0 ? (
          <div className="empty-state">No SkillCam assessment modules are assigned to this job.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {assessmentModules.map((module) => (
              <div
                key={module.id}
                style={{ padding: '12px 14px', border: '1px solid #e2e8f0', borderRadius: 8 }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
                  <strong style={{ color: '#0f172a' }}>{module.name}</strong>
                  <Badge status={module.is_required ? 'required' : 'optional'} />
                </div>
                {module.description && (
                  <p style={{ margin: '6px 0 0', color: '#475569', fontSize: 13, lineHeight: 1.5 }}>
                    {module.description}
                  </p>
                )}
                <div style={{ marginTop: 8, color: '#64748b', fontSize: 12 }}>
                  Weight: {module.weight ?? 1}
                  {' · '}
                  {module.attempt_limit === 'many'
                    ? `Multiple attempts (${module.result_policy || 'last'} result)`
                    : 'One attempt'}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}
