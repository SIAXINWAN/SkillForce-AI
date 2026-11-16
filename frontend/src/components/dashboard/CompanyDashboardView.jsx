import { useNavigate } from 'react-router-dom';
import { MetricCard, FunnelBarChart, DonutProgressChart } from './DashboardCharts';
import { Button, Card } from '../ui';

export default function CompanyDashboardView({ data }) {
  const navigate = useNavigate();
  const { overview = {}, cards = [], charts = {}, recent_applications = [] } = data;
  const isNewCompany = overview.is_new_company;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* 3-Step Guided Workflow Banner for New or Growing Companies */}
      <Card>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '16px' }}>⚡</span>
              <strong style={{ fontSize: '15px', color: '#0f172a' }}>
                SkillCam Practical AI Recruitment Engine
              </strong>
              {isNewCompany && (
                <span className="badge badge-yellow" style={{ fontSize: '11px' }}>
                  Quick Start Recommended
                </span>
              )}
            </div>
            <p className="text-muted" style={{ margin: '4px 0 0', fontSize: '13px' }}>
              From AI visual skill training to hiring verified TVET candidates in 3 structured phases:
            </p>
          </div>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: 14,
          }}
        >
          {/* STEP 1 */}
          <div
            style={{
              padding: '16px',
              borderRadius: 10,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <span className="badge badge-blue" style={{ fontSize: '11px', marginBottom: 8, display: 'inline-block' }}>
                Step 1 · AI Vision
              </span>
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>
                Train Custom AI Model
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4, lineHeight: 1.5 }}>
                Record webcam samples to teach AI your workshop tools, safety PPE, or hand gestures.
              </div>
            </div>
            <Button size="sm" onClick={() => navigate('/company/ai-models/train')}>
              Train Model →
            </Button>
          </div>

          {/* STEP 2 */}
          <div
            style={{
              padding: '16px',
              borderRadius: 10,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <span className="badge badge-purple" style={{ fontSize: '11px', marginBottom: 8, display: 'inline-block' }}>
                Step 2 · Standards
              </span>
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>
                Create Assessment Module
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4, lineHeight: 1.5 }}>
                Configure candidate instructions, duration, pass threshold, and SOP sequence rubrics.
              </div>
            </div>
            <Button size="sm" onClick={() => navigate('/company/assessment-modules/new')}>
              Create Module →
            </Button>
          </div>

          {/* STEP 3 */}
          <div
            style={{
              padding: '16px',
              borderRadius: 10,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 12,
            }}
          >
            <div>
              <span className="badge badge-green" style={{ fontSize: '11px', marginBottom: 8, display: 'inline-block' }}>
                Step 3 · Recruitment
              </span>
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>
                Publish Job Vacancy
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4, lineHeight: 1.5 }}>
                Bind assessment modules. Candidates perform live in SkillCam before you interview and hire.
              </div>
            </div>
            <Button size="sm" variant="primary" onClick={() => navigate('/company/jobs/new')}>
              Post Job Vacancy →
            </Button>
          </div>
        </div>
      </Card>

      {/* Metric Cards with Direct Detail Links */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        {cards.map((c) => (
          <MetricCard
            key={c.key}
            label={c.label}
            value={c.value}
            subtext={c.subtext}
            link={c.link}
            badge={c.badge}
            badgeVariant={c.badgeVariant}
            onClick={() => c.link && navigate(c.link)}
          />
        ))}
      </div>

      {/* Visual Analytics Section: Hiring Funnel & Status Breakdown */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 20 }}>
        <FunnelBarChart
          stages={charts.hiring_funnel}
          title="Recruitment Pipeline Funnel"
          subtitle="Conversion from applied candidates to successfully hired TVET workers"
          onStageClick={() => navigate('/company/applications')}
        />

        <DonutProgressChart
          items={charts.status_distribution}
          title="Application Status Breakdown"
          subtitle="Current distribution across all candidate submissions"
          totalLabel="Applications"
        />
      </div>

      {/* Recent Candidate Submissions */}
      <Card
        title="Recent Candidate Applications"
        actions={
          <Button size="sm" variant="secondary" onClick={() => navigate('/company/applications')}>
            View All Applications →
          </Button>
        }
      >
        {recent_applications.length === 0 ? (
          <div className="text-muted" style={{ padding: '16px 0', textAlign: 'center' }}>
            No candidate applications received yet. Publish open vacancies to attract TVET talent!
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {recent_applications.map((app) => (
              <div
                key={app.id}
                onClick={() => navigate(`/company/applications/${app.id}`)}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '12px 16px',
                  borderRadius: 8,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
              >
                <div>
                  <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>
                    {app.student_name}
                  </div>
                  <div style={{ fontSize: '12px', color: '#64748b', marginTop: 2 }}>
                    Applied for: <span style={{ fontWeight: 500, color: '#334155' }}>{app.job_title}</span>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <span className="badge badge-blue" style={{ textTransform: 'capitalize' }}>
                    {app.status}
                  </span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>{app.applied_at}</span>
                  <span style={{ fontSize: '13px', color: '#2563eb' }}>→</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
