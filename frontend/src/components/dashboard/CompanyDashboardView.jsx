import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MetricCard, FunnelBarChart, DonutProgressChart } from './DashboardCharts';
import { Button, Card } from '../ui';

export default function CompanyDashboardView({ data }) {
  const navigate = useNavigate();
  const [analyticsMode, setAnalyticsMode] = useState('before_hired'); // 'before_hired' | 'after_hired'
  const { overview = {}, cards = [], charts = {}, recent_applications = [] } = data;
  const isNewCompany = overview.is_new_company;

  const beforeHired = charts.before_hired || {
    hiring_funnel: charts.hiring_funnel || [],
    status_distribution: charts.status_distribution || [],
  };

  const afterHired = charts.after_hired || {
    task_pipeline: [],
    receipt_distribution: [],
  };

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
              background: isNewCompany ? '#eff6ff' : '#f8fafc',
              border: isNewCompany ? '1.5px solid #3b82f6' : '1px solid #e2e8f0',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 12,
              boxShadow: isNewCompany ? '0 2px 8px rgba(59, 130, 246, 0.15)' : 'none',
            }}
          >
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span className="badge badge-blue" style={{ fontSize: '11px' }}>
                  Step 1 · AI Vision
                </span>
                {isNewCompany && (
                  <span className="badge badge-green" style={{ fontSize: '10px', fontWeight: 700 }}>
                    Start Here
                  </span>
                )}
              </div>
              <div style={{ fontWeight: 700, fontSize: '14px', color: '#1e293b' }}>
                Train Custom AI Model
              </div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4, lineHeight: 1.5 }}>
                Record webcam samples to teach AI your workshop tools, safety PPE, or hand gestures.
              </div>
            </div>
            <Button
              size="sm"
              variant={isNewCompany ? 'primary' : 'secondary'}
              onClick={() => navigate('/company/ai-models/train')}
            >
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
            <Button
              size="sm"
              variant={isNewCompany ? 'secondary' : 'primary'}
              onClick={() => navigate('/company/jobs/new')}
            >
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

      {/* Visual Analytics Section with Before Hired / After Hired Switch */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
              Performance & Pipeline Analytics
            </h2>
            <p className="text-muted" style={{ margin: '3px 0 0', fontSize: '13px' }}>
              Comprehensive insights across talent acquisition and active workforce operations
            </p>
          </div>

          {/* Mode Switch Toggle */}
          <div
            style={{
              display: 'inline-flex',
              padding: '4px',
              borderRadius: '10px',
              background: '#f1f5f9',
              border: '1px solid #e2e8f0',
            }}
          >
            <button
              type="button"
              onClick={() => setAnalyticsMode('before_hired')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                borderRadius: '8px',
                border: 'none',
                background: analyticsMode === 'before_hired' ? '#ffffff' : 'transparent',
                color: analyticsMode === 'before_hired' ? '#1e293b' : '#64748b',
                fontWeight: 600,
                fontSize: '13px',
                boxShadow: analyticsMode === 'before_hired' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <span>🎯</span> Talent Acquisition
            </button>
            <button
              type="button"
              onClick={() => setAnalyticsMode('after_hired')}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                padding: '6px 14px',
                borderRadius: '8px',
                border: 'none',
                background: analyticsMode === 'after_hired' ? '#ffffff' : 'transparent',
                color: analyticsMode === 'after_hired' ? '#1e293b' : '#64748b',
                fontWeight: 600,
                fontSize: '13px',
                boxShadow: analyticsMode === 'after_hired' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
            >
              <span>💼</span> Workforce Operations
            </button>
          </div>
        </div>

        {/* Dynamic Analytics Visuals */}
        {analyticsMode === 'before_hired' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 20 }}>
            <FunnelBarChart
              stages={beforeHired.hiring_funnel}
              title="Recruitment Pipeline Funnel"
              subtitle="Conversion from applied candidates to successfully hired TVET workers"
              onStageClick={() => navigate('/company/applications')}
            />

            <DonutProgressChart
              items={beforeHired.status_distribution}
              title="Candidate Application Status"
              subtitle="Current distribution across all candidate submissions"
              totalLabel="Applications"
            />
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(400px, 1fr))', gap: 20 }}>
            <FunnelBarChart
              stages={afterHired.task_pipeline}
              title="Worker Task Execution Pipeline"
              subtitle="Delivery status across all client order task assignments"
              onStageClick={() => navigate('/company/reviews')}
            />

            <DonutProgressChart
              items={afterHired.receipt_distribution}
              title="Worker Expense Claims Status"
              subtitle="Reimbursement status of receipts submitted by TVET workers"
              totalLabel="Claims"
            />
          </div>
        )}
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
