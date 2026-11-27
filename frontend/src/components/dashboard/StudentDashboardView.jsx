import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { EMPLOYMENT_TYPES } from '../../utils/options';
import { MetricCard } from './DashboardCharts';
import { Button, Card, Input, Select } from '../ui';

export default function StudentDashboardView({ data }) {
  const navigate = useNavigate();
  const { overview = {}, cards = [], worker_stats = null, recent_applications = [], recommended_jobs = [] } = data;
  const isWorker = Boolean(overview.is_worker);

  // JobStreet-style live search state for Student mode
  const [searchTerm, setSearchTerm] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const handleJobSearch = async (e) => {
    e.preventDefault();
    setSearching(true);
    try {
      const res = await client.get('/student/jobs', {
        params: {
          search: searchTerm.trim(),
          employment_type: employmentType,
          per_page: 6,
        },
      });
      const items = (res.data?.data?.data || res.data?.data || []).map((j) => ({
        id: j.id,
        title: j.title,
        company_name: j.company?.name || j.company_name || 'Company',
        location: j.location || 'Remote / Flexible',
        employment_type: j.employment_type,
        closing_date: j.closing_date || '-',
        has_applied: Boolean(j.has_applied),
      }));
      setSearchResults(items);
    } catch {
      setSearchResults(null);
    } finally {
      setSearching(false);
    }
  };

  const resetSearch = () => {
    setSearchTerm('');
    setEmploymentType('');
    setSearchResults(null);
  };

  // =========================================================================
  // VIEW A: EMPLOYED WORKER DASHBOARD (Assignments, Expenses & Badges First)
  // =========================================================================
  if (isWorker && worker_stats) {
    const recentTasks = worker_stats.recent_tasks || [];
    const recentReceipts = worker_stats.recent_receipts || [];

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
        {/* Primary Worker Duty Header Card */}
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
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '20px' }}>💼</span>
                <strong style={{ fontSize: '17px', color: '#0f172a' }}>
                  Employed Worker Operations Center
                </strong>
                <span className="badge badge-green" style={{ fontSize: '11px' }}>
                  Active Specialist
                </span>
              </div>
              <p className="text-muted" style={{ margin: '4px 0 0', fontSize: '13px' }}>
                Employed at <strong style={{ color: '#1e293b' }}>{worker_stats.company_name}</strong> · Role: {worker_stats.job_title} · Started: {worker_stats.start_date}
              </p>
            </div>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Button size="sm" variant="primary" onClick={() => navigate('/student/tasks')}>
                My Assignments →
              </Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/receipts')}>
                Expense Claims →
              </Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/portfolio')}>
                Portfolio &amp; Badges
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
                background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)',
                padding: '16px 18px',
                borderRadius: 10,
                border: '1px solid #bfdbfe',
                cursor: 'pointer',
              }}
              onClick={() => navigate('/student/tasks')}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8' }}>Assigned Work Tasks</div>
              <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', margin: '4px 0' }}>
                {worker_stats.tasks.in_progress} Ongoing
              </div>
              <div style={{ fontSize: '12px', color: '#475569' }}>
                {worker_stats.tasks.completed} Approved · {worker_stats.tasks.submitted} Under Review
              </div>
            </div>

            <div
              style={{
                background: 'linear-gradient(135deg, #ecfdf5 0%, #ffffff 100%)',
                padding: '16px 18px',
                borderRadius: 10,
                border: '1px solid #a7f3d0',
                cursor: 'pointer',
              }}
              onClick={() => navigate('/student/receipts')}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#047857' }}>Expense Claims</div>
              <div style={{ fontSize: '26px', fontWeight: 800, color: '#0f172a', margin: '4px 0' }}>
                RM {worker_stats.receipts.total_claimed}
              </div>
              <div style={{ fontSize: '12px', color: '#475569' }}>
                {worker_stats.receipts.pending} Pending · {worker_stats.receipts.paid} Reimbursed
              </div>
            </div>

            <div
              style={{
                background: 'linear-gradient(135deg, #f5f3ff 0%, #ffffff 100%)',
                padding: '16px 18px',
                borderRadius: 10,
                border: '1px solid #ddd6fe',
                cursor: 'pointer',
              }}
              onClick={() => navigate('/student/portfolio')}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#6d28d9' }}>Achievements &amp; Badges</div>
              <div style={{ fontSize: '26px', fontWeight: 800, color: '#7c3aed', margin: '4px 0' }}>
                {worker_stats.achievements_count} Badges
              </div>
              <div style={{ fontSize: '12px', color: '#475569' }}>
                Verified workplace credentials
              </div>
            </div>
          </div>
        </Card>

        {/* 2-Column Live Tasks & Expense Claims */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
          <Card
            title="Recent Assigned Tasks"
            actions={
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/tasks')}>
                All Tasks →
              </Button>
            }
          >
            {recentTasks.length === 0 ? (
              <div className="text-muted" style={{ padding: '16px 0', textAlign: 'center' }}>
                No tasks assigned yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recentTasks.map((task) => (
                  <div
                    key={task.id}
                    onClick={() => navigate(`/student/tasks/${task.id}`)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '12px 14px',
                      borderRadius: 8,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      cursor: 'pointer',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{task.title}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        {task.location} · Dispatched {task.dispatch_date}
                      </div>
                    </div>
                    <span className={`badge ${task.status === 'approved' ? 'badge-green' : task.status === 'submitted' ? 'badge-purple' : 'badge-blue'}`} style={{ textTransform: 'capitalize' }}>
                      {task.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card
            title="Recent Expense Claims"
            actions={
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/receipts')}>
                All Claims →
              </Button>
            }
          >
            {recentReceipts.length === 0 ? (
              <div className="text-muted" style={{ padding: '16px 0', textAlign: 'center' }}>
                No expense claims submitted yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recentReceipts.map((rec) => (
                  <div
                    key={rec.id}
                    onClick={() => navigate(`/student/receipts/${rec.id}`)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '12px 14px',
                      borderRadius: 8,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      cursor: 'pointer',
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{rec.title}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        {rec.task_title} · {rec.expense_date}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>RM {rec.amount}</div>
                      <span className={`badge ${rec.status === 'paid' ? 'badge-green' : rec.status === 'approved' ? 'badge-blue' : 'badge-orange'}`} style={{ textTransform: 'capitalize', fontSize: '11px' }}>
                        {rec.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Secondary Job Board Access for Workers */}
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <strong style={{ fontSize: '15px', color: '#0f172a' }}>🔍 Looking for Future Opportunities?</strong>
              <p className="text-muted" style={{ margin: '2px 0 0', fontSize: '13px' }}>
                You still have full access to browse open TVET vacancies and track your applications.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/applications')}>
                My Applications
              </Button>
              <Button size="sm" variant="primary" onClick={() => navigate('/student/jobs')}>
                Browse Job Board →
              </Button>
            </div>
          </div>
        </Card>
      </div>
    );
  }

  // =========================================================================
  // VIEW B: STUDENT / JOB SEEKER DASHBOARD (JobStreet-Style Job Discovery First)
  // =========================================================================
  const displayedJobs = searchResults !== null ? searchResults : recommended_jobs;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      {/* JobStreet-Style Hero Search & Direct Apply Feed */}
      <Card>
        <div
          style={{
            background: 'linear-gradient(120deg, #eff6ff 0%, #f5f3ff 60%, #ecfdf5 100%)',
            borderRadius: 12,
            padding: '20px 22px',
            marginBottom: 18,
            border: '1px solid #dbeafe',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginBottom: 14 }}>
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: '19px', fontWeight: 800, color: '#0f172a' }}>
                🔍 Find Your Next Hands-On TVET Role
              </h2>
              <p style={{ margin: 0, fontSize: '13px', color: '#475569' }}>
                Browse verified employer vacancies, apply in seconds, and prove your skills with SkillCam AI.
              </p>
            </div>
            <Button size="sm" variant="secondary" onClick={() => navigate('/student/jobs')}>
              Full Job Board →
            </Button>
          </div>

          <form
            onSubmit={handleJobSearch}
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(200px, 1.8fr) minmax(160px, 1fr) auto',
              gap: 10,
              alignItems: 'center',
            }}
          >
            <Input
              name="search"
              placeholder="Search job title, skill, or location..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            <Select
              name="employment_type"
              value={employmentType}
              onChange={(e) => setEmploymentType(e.target.value)}
              options={[{ value: '', label: 'All Employment Types' }, ...EMPLOYMENT_TYPES]}
            />
            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              <Button type="submit" variant="primary" disabled={searching}>
                {searching ? 'Searching...' : 'Search Jobs'}
              </Button>
              {searchResults !== null && (
                <Button type="button" variant="secondary" onClick={resetSearch}>
                  Reset
                </Button>
              )}
            </div>
          </form>
        </div>

        {/* JobStreet-Style Job Cards Grid */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <strong style={{ fontSize: '15px', color: '#0f172a' }}>
            {searchResults !== null ? `Search Results (${displayedJobs.length})` : 'Open TVET Vacancies Ready for Application'}
          </strong>
          <span style={{ fontSize: '12px', color: '#64748b' }}>Click any role to view details &amp; apply</span>
        </div>

        {displayedJobs.length === 0 ? (
          <div className="empty-state" style={{ padding: '28px 16px' }}>
            No matching open jobs found. Try clearing your search filter.
          </div>
        ) : (
          <div className="job-board-grid">
            {displayedJobs.map((job) => (
              <button
                key={job.id}
                type="button"
                className="job-card"
                onClick={() => navigate(`/student/jobs/${job.id}`)}
              >
                <div className="job-card-header">
                  <span className="job-card-type">
                    {job.employment_type ? job.employment_type.replace('_', ' ') : 'Open Role'}
                  </span>
                  {job.has_applied ? (
                    <span className="job-card-status applied">Applied ✓</span>
                  ) : (
                    <span className="job-card-status open">Open</span>
                  )}
                </div>

                <h3>{job.title}</h3>

                <div className="job-card-meta">
                  <span className="job-card-label">Company</span>
                  <strong>{job.company_name}</strong>
                </div>

                <div className="job-card-meta">
                  <span className="job-card-label">Location</span>
                  <strong>{job.location}</strong>
                </div>

                <div className="job-card-footer">
                  <span>{job.has_applied ? 'View application' : 'View & Apply now'}</span>
                  <span aria-hidden="true">→</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

      {/* Compact Application & Assessment Tracker */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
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

      {/* My Recent Applications Status */}
      <Card
        title="My Job Applications & Interviews"
        actions={
          <Button size="sm" variant="secondary" onClick={() => navigate('/student/applications')}>
            All Applications →
          </Button>
        }
      >
        {recent_applications.length === 0 ? (
          <div className="text-muted" style={{ padding: '16px 0', textAlign: 'center' }}>
            You haven&apos;t applied to any roles yet. Pick an open job above to get started!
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
    </div>
  );
}
