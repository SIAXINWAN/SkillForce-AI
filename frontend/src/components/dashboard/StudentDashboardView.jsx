import { useNavigate } from 'react-router-dom';
import { MetricCard } from './DashboardCharts';
import { Button, Card } from '../ui';

export default function StudentDashboardView({ data }) {
  const navigate = useNavigate();
  const { overview = {}, cards = [], worker_stats = null, recent_applications = [], recommended_jobs = [] } = data;
  const isWorker = overview.is_worker;
  const isNewStudent = overview.is_new_student;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* 1. Worker Duty Center (Visible ONLY for Hired Students / Workers) */}
      {isWorker && worker_stats && (
        <Card>
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              paddingBottom: 14,
              borderBottom: '1px solid #f1f5f9',
              marginBottom: 16,
            }}
          >
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontSize: '18px' }}>💼</span>
                <strong style={{ fontSize: '16px', color: '#0f172a' }}>
                  Employed TVET Worker Operations Center
                </strong>
                <span className="badge badge-green" style={{ fontSize: '11px' }}>
                  Active Specialist
                </span>
              </div>
              <p className="text-muted" style={{ margin: '4px 0 0', fontSize: '13px' }}>
                Employed at <strong style={{ color: '#1e293b' }}>{worker_stats.company_name}</strong> · Role: {worker_stats.job_title}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" onClick={() => navigate('/student/tasks')}>
                View My Tasks →
              </Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/receipts')}>
                Submit Expense Claims →
              </Button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
              gap: 14,
            }}
          >
            <div
              style={{
                background: '#f8fafc',
                padding: '14px 16px',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                cursor: 'pointer',
              }}
              onClick={() => navigate('/student/tasks')}
            >
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>Assigned Tasks</div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: '4px 0' }}>
                {worker_stats.tasks.in_progress} Ongoing
              </div>
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                {worker_stats.tasks.completed} Completed · {worker_stats.tasks.submitted} Under Review
              </div>
            </div>

            <div
              style={{
                background: '#f8fafc',
                padding: '14px 16px',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                cursor: 'pointer',
              }}
              onClick={() => navigate('/student/receipts')}
            >
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>Expense Claims</div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a', margin: '4px 0' }}>
                RM {worker_stats.receipts.total_claimed}
              </div>
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                {worker_stats.receipts.pending} Pending · {worker_stats.receipts.paid} Reimbursed
              </div>
            </div>

            <div
              style={{
                background: '#f8fafc',
                padding: '14px 16px',
                borderRadius: 8,
                border: '1px solid #e2e8f0',
                cursor: 'pointer',
              }}
              onClick={() => navigate('/student/portfolio')}
            >
              <div style={{ fontSize: '12px', fontWeight: 600, color: '#64748b' }}>Achievements & Badges</div>
              <div style={{ fontSize: '24px', fontWeight: 700, color: '#7c3aed', margin: '4px 0' }}>
                {worker_stats.achievements_count} Badges
              </div>
              <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                Verified workplace achievements
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* 2. New Student Onboarding Quick Guide */}
      {isNewStudent && (
        <Card>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <span style={{ fontSize: '20px' }}>🚀</span>
            <div>
              <strong style={{ fontSize: '15px', color: '#0f172a' }}>Welcome to Talentry TVET Career Platform!</strong>
              <p className="text-muted" style={{ margin: '2px 0 0', fontSize: '13px' }}>
                Complete practical skill assessments and land hands-on apprenticeship roles in 3 easy steps:
              </p>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12 }}>
            <div style={{ padding: '14px', borderRadius: 8, background: '#eff6ff', border: '1px solid #bfdbfe', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13px', color: '#1e40af' }}>1. Explore TVET Jobs</div>
                <div style={{ fontSize: '12px', color: '#3b82f6', marginTop: 4, lineHeight: 1.5 }}>
                  Browse verified employer vacancies matching your electrical, welding, or mechanical specialization.
                </div>
              </div>
              <Button size="sm" variant="primary" style={{ marginTop: 12 }} onClick={() => navigate('/student/jobs')}>
                Browse Jobs →
              </Button>
            </div>

            <div style={{ padding: '14px', borderRadius: 8, background: '#f5f3ff', border: '1px solid #ddd6fe', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13px', color: '#5b21b6' }}>2. Practical Assessment</div>
                <div style={{ fontSize: '12px', color: '#6d28d9', marginTop: 4, lineHeight: 1.5 }}>
                  Perform real workshop tasks in front of your webcam to prove your practical skills to employers.
                </div>
              </div>
              <div style={{ marginTop: 12, padding: '6px 10px', background: 'rgba(255,255,255,0.7)', border: '1px dashed #c4b5fd', borderRadius: 6, fontSize: '11.5px', color: '#6d28d9', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>🔒</span> Unlocks when invited by employer
              </div>
            </div>

            <div style={{ padding: '14px', borderRadius: 8, background: '#f0fdf4', border: '1px solid #bbf7d0', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13px', color: '#166534' }}>3. Digital Portfolio</div>
                <div style={{ fontSize: '12px', color: '#15803d', marginTop: 4, lineHeight: 1.5 }}>
                  Get hired, complete verified tasks, log proofs, and earn shareable workplace credential badges.
                </div>
              </div>
              <div style={{ marginTop: 12, padding: '6px 10px', background: 'rgba(255,255,255,0.7)', border: '1px dashed #86efac', borderRadius: 6, fontSize: '11.5px', color: '#15803d', fontWeight: 600, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>🔒</span> Unlocks upon employment & tasks
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Top Metric Cards with Direct Navigation */}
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

      {/* 2-Column Section: My Applications Status & Recommended Jobs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(380px, 1fr))', gap: 20 }}>
        {/* Applications Tracking */}
        <Card
          title="Recent Job Applications"
          actions={
            <Button size="sm" variant="secondary" onClick={() => navigate('/student/applications')}>
              All Applications →
            </Button>
          }
        >
          {recent_applications.length === 0 ? (
            <div className="text-muted" style={{ padding: '16px 0', textAlign: 'center' }}>
              You haven't submitted any job applications yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recent_applications.map((app) => (
                <div
                  key={app.id}
                  onClick={() => navigate(`/student/applications/${app.id}`)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    transition: 'background 0.15s ease',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{app.job_title}</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>{app.company_name}</div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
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

        {/* Recommended Opportunities */}
        <Card
          title="Featured TVET Opportunities"
          actions={
            <Button size="sm" variant="secondary" onClick={() => navigate('/student/jobs')}>
              Explore Job Board →
            </Button>
          }
        >
          {recommended_jobs.length === 0 ? (
            <div className="text-muted" style={{ padding: '16px 0', textAlign: 'center' }}>
              No open vacancies currently listed.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {recommended_jobs.map((job) => (
                <div
                  key={job.id}
                  onClick={() => navigate(`/student/jobs/${job.id}`)}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '12px 14px',
                    borderRadius: 8,
                    background: '#f8fafc',
                    border: '1px solid #e2e8f0',
                    cursor: 'pointer',
                    transition: 'background 0.15s ease',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{job.title}</div>
                    <div style={{ fontSize: '12px', color: '#64748b' }}>
                      {job.company_name} · <span style={{ color: '#2563eb' }}>{job.location}</span>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span className="badge badge-purple" style={{ textTransform: 'capitalize' }}>
                      {job.employment_type?.replace('_', ' ')}
                    </span>
                    <span style={{ fontSize: '13px', color: '#2563eb' }}>Apply →</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
