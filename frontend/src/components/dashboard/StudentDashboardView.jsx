import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { EMPLOYMENT_TYPES } from '../../utils/options';
import { MALAYSIA_STATES } from '../../utils/malaysiaLocations';
import { formatSalaryRange } from '../../utils/salary';
import { formatDate } from '../../utils/format';
import { collectSuggestions } from '../../utils/suggestions';
import { MetricCard } from './DashboardCharts';
import { Button, Card, Input, Select } from '../ui';

export default function StudentDashboardView({ data }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { overview = {}, cards = [], worker_stats = null, recent_applications = [], recommended_jobs = [] } = data;
  const isWorker = Boolean(overview.is_worker);

  // JobStreet-style live search state for Student mode
  const [searchTerm, setSearchTerm] = useState('');
  const [employmentType, setEmploymentType] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [minSalary, setMinSalary] = useState('');
  const [maxSalary, setMaxSalary] = useState('');
  const [hideApplied, setHideApplied] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const debouncedSearchTerm = useDebouncedValue(searchTerm, 120);
  const debouncedMinSalary = useDebouncedValue(minSalary, 180);
  const debouncedMaxSalary = useDebouncedValue(maxSalary, 180);

  const jobSuggestions = useMemo(
    () => collectSuggestions(
      [...(recommended_jobs || []), ...(searchResults || [])],
      [(j) => j.title, (j) => j.location, (j) => j.company_name]
    ),
    [recommended_jobs, searchResults]
  );

  useEffect(() => {
    const hasActiveFilter = Boolean(
      debouncedSearchTerm.trim() || employmentType || locationFilter || debouncedMinSalary || debouncedMaxSalary || hideApplied
    );
    if (!hasActiveFilter) {
      setSearchResults(null);
      return;
    }
    let cancelled = false;
    setSearching(true);
    client.get('/student/jobs', {
      params: {
        search: debouncedSearchTerm.trim(),
        employment_type: employmentType,
        location: locationFilter,
        min_salary: debouncedMinSalary,
        max_salary: debouncedMaxSalary,
        hide_applied: hideApplied ? '1' : '',
        per_page: 6,
      },
    })
      .then((res) => {
        if (cancelled) return;
        const items = (res.data?.data?.data || res.data?.data || []).map((j) => ({
          id: j.id,
          title: j.title,
          company_name: j.company?.name || j.company_name || 'Company',
          location: j.location || 'Remote / Flexible',
          employment_type: j.employment_type,
          salary_min: j.salary_min,
          salary_max: j.salary_max,
          closing_date: formatDate(j.closing_date),
          has_applied: Boolean(j.has_applied),
        }));
        setSearchResults(items);
      })
      .catch(() => {
        if (!cancelled) setSearchResults(null);
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => { cancelled = true; };
  }, [debouncedSearchTerm, employmentType, locationFilter, debouncedMinSalary, debouncedMaxSalary, hideApplied]);

  const handleJobSearch = async (e) => {
    e.preventDefault();
    setSearching(true);
    try {
      const res = await client.get('/student/jobs', {
        params: {
          search: searchTerm.trim(),
          employment_type: employmentType,
          location: locationFilter,
          min_salary: minSalary,
          max_salary: maxSalary,
          hide_applied: hideApplied ? '1' : '',
          per_page: 6,
        },
      });
      const items = (res.data?.data?.data || res.data?.data || []).map((j) => ({
        id: j.id,
        title: j.title,
        company_name: j.company?.name || j.company_name || 'Company',
        location: j.location || 'Remote / Flexible',
        employment_type: j.employment_type,
        salary_min: j.salary_min,
        salary_max: j.salary_max,
        closing_date: formatDate(j.closing_date),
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
    setLocationFilter('');
    setMinSalary('');
    setMaxSalary('');
    setHideApplied(false);
    setSearchResults(null);
  };

  // =========================================================================
  // VIEW A: EMPLOYED WORKER DASHBOARD (Assignments, Expenses & Badges First)
  // =========================================================================
  if (isWorker && worker_stats) {
    const companies = worker_stats.companies || [];
    const recentTasks = worker_stats.recent_tasks || [];
    const recentReceipts = worker_stats.recent_receipts || [];
    const needsCorrectionCount = worker_stats.tasks.needs_correction || 0;

    const formatTaskStatus = (status) =>
      String(status || '')
        .replace(/_/g, ' ')
        .replace(/\b\w/g, (ch) => ch.toUpperCase());

    const taskBadgeClass = (status) => {
      if (status === 'approved') return 'badge-green';
      if (status === 'submitted') return 'badge-purple';
      if (status === 'needs_correction') return 'badge-red';
      return 'badge-blue';
    };

    const formatEmploymentType = (type) => (
      EMPLOYMENT_TYPES.find((option) => option.value === type)?.label
        ?? (type ? type.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase()) : 'Not specified')
    );

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        {/* Compact Employment Status Strip */}
        <Card>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '18px' }} aria-hidden="true">&#128188;</span>
                  <strong style={{ fontSize: '16px', color: '#0f172a' }}>
                    Hired Workspaces ({companies.length})
                  </strong>
                  <span className="badge badge-green" style={{ fontSize: '11px' }}>
                    Active Worker
                  </span>
                </div>
              </div>
            </div>

            {companies.length > 0 && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
                {companies.map((company) => (
                  <div
                    key={company.id}
                    style={{
                      background: '#f8fafc',
                      color: '#334155',
                      border: '1px solid #e2e8f0',
                      borderRadius: 8,
                      padding: '10px 12px',
                    }}
                  >
                    <strong style={{ display: 'block', color: '#0f172a', fontSize: 13 }}>{company.name}</strong>
                    <div style={{ marginTop: 6, color: '#64748b', fontSize: 12 }}>
                      Position: <span style={{ color: '#334155', fontWeight: 500 }}>{company.role || 'Not specified'}</span>
                    </div>
                    <div style={{ marginTop: 3, color: '#64748b', fontSize: 12 }}>
                      Employment type: <span style={{ color: '#334155', fontWeight: 500 }}>{formatEmploymentType(company.employment_type)}</span>
                    </div>
                    {company.start_date && company.start_date !== '-' && (
                      <div style={{ marginTop: 3, color: '#64748b', fontSize: 12 }}>
                        Started: <span style={{ color: '#334155', fontWeight: 500 }}>{company.start_date}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
                paddingTop: 12,
                borderTop: '1px solid #f1f5f9',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '6px 16px', fontSize: '12.5px', color: '#475569' }}>
                <span>
                  <strong style={{ color: '#0f172a' }}>{worker_stats.tasks?.in_progress ?? 0}</strong> In Progress Tasks
                </span>
                <span style={{ color: '#cbd5e1' }}>&#183;</span>
                <span>
                  <strong style={{ color: '#0f172a' }}>
                    {worker_stats.receipts?.pending_amount !== undefined
                      ? `RM ${Number(worker_stats.receipts.pending_amount || 0).toFixed(2)}`
                      : `${worker_stats.receipts?.pending ?? 0} Pending`}
                  </strong>{' '}
                  Claims
                </span>
                <span style={{ color: '#cbd5e1' }}>&#183;</span>
                <span>
                  <strong style={{ color: '#0f172a' }}>{worker_stats.achievements?.total ?? 0}</strong> Verified Badges
                </span>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <Button size="sm" variant="primary" onClick={() => navigate('/student/tasks')}>
                  My Assignments &#8594;
                </Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('/student/receipts')}>
                  Expense Claims
                </Button>
                <Button size="sm" variant="secondary" onClick={() => navigate('/student/portfolio')}>
                  Portfolio &amp; Badges
                </Button>
              </div>
            </div>
          </div>
        </Card>

        {/* Urgent Attention Alert if any task needs correction */}
        {needsCorrectionCount > 0 && (
          <div
            onClick={() => navigate('/student/tasks')}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: 12,
              padding: '12px 16px',
              borderRadius: 10,
              background: '#fff7ed',
              border: '1px solid #fdba74',
              cursor: 'pointer',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 20, borderRadius: '50%', background: '#ffedd5', fontWeight: 700 }} aria-hidden="true">!</span>
              <div>
                <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#9a3412' }}>
                  {needsCorrectionCount} {needsCorrectionCount === 1 ? 'task requires' : 'tasks require'} correction
                </div>
                <div style={{ fontSize: '12px', color: '#c2410c' }}>
                  Review company feedback, update your progress, and resubmit for approval.
                </div>
              </div>
            </div>
            <Button size="sm" variant="primary" onClick={(e) => { e.stopPropagation(); navigate('/student/tasks'); }}>
              Review Tasks &#8594;
            </Button>
          </div>
        )}

        {/* Uniform 2x2 Worker KPI Grid */}
        <div className="worker-kpi-grid">
          <div
            style={{
              background: 'linear-gradient(135deg, #eff6ff 0%, #ffffff 100%)',
              padding: '16px 18px',
              borderRadius: 12,
              border: '1px solid #bfdbfe',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 6,
            }}
            onClick={() => navigate('/student/tasks')}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#1d4ed8', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Ongoing Tasks
            </div>
            <div style={{ fontSize: 'clamp(20px, 2vw, 26px)', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap' }}>
              {worker_stats.tasks.in_progress}
            </div>
            <div style={{ fontSize: '12px', color: '#475569' }}>
              {worker_stats.tasks.completed} Approved &#183; {worker_stats.tasks.submitted} Under Review
            </div>
          </div>

          <div
            style={{
              background: needsCorrectionCount > 0
                ? 'linear-gradient(135deg, #fff7ed 0%, #ffffff 100%)'
                : 'linear-gradient(135deg, #f8fafc 0%, #ffffff 100%)',
              padding: '16px 18px',
              borderRadius: 12,
              border: needsCorrectionCount > 0 ? '1px solid #fdba74' : '1px solid #e2e8f0',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 6,
            }}
            onClick={() => navigate('/student/tasks')}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: needsCorrectionCount > 0 ? '#c2410c' : '#475569', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Needs Correction
            </div>
            <div style={{ fontSize: 'clamp(20px, 2vw, 26px)', fontWeight: 800, color: needsCorrectionCount > 0 ? '#c2410c' : '#0f172a', whiteSpace: 'nowrap' }}>
              {needsCorrectionCount}
            </div>
            <div style={{ fontSize: '12px', color: '#475569' }}>
              {needsCorrectionCount > 0 ? 'Action required' : 'All tasks on track'}
            </div>
          </div>

          <div
            style={{
              background: 'linear-gradient(135deg, #ecfdf5 0%, #ffffff 100%)',
              padding: '16px 18px',
              borderRadius: 12,
              border: '1px solid #a7f3d0',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 6,
            }}
            onClick={() => navigate('/student/receipts')}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#047857', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Reimbursed Claims
            </div>
            <div style={{ fontSize: 'clamp(18px, 1.8vw, 24px)', fontWeight: 800, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              RM {worker_stats.receipts.total_claimed}
            </div>
            <div style={{ fontSize: '12px', color: '#475569' }}>
              {worker_stats.receipts.pending} Pending &#183; {worker_stats.receipts.paid} Paid
            </div>
          </div>

          <div
            style={{
              background: 'linear-gradient(135deg, #f5f3ff 0%, #ffffff 100%)',
              padding: '16px 18px',
              borderRadius: 12,
              border: '1px solid #ddd6fe',
              cursor: 'pointer',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
              gap: 6,
            }}
            onClick={() => navigate('/student/portfolio')}
          >
            <div style={{ fontSize: '12px', fontWeight: 700, color: '#6d28d9', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Verified Badges
            </div>
            <div style={{ fontSize: 'clamp(20px, 2vw, 26px)', fontWeight: 800, color: '#7c3aed', whiteSpace: 'nowrap' }}>
              {worker_stats.achievements_count}
            </div>
            <div style={{ fontSize: '12px', color: '#475569' }}>
              Digital portfolio credentials
            </div>
          </div>
        </div>

        {/* 2-Column Live Tasks & Expense Claims */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', gap: 20 }}>
          <Card
            title="My Assigned Tasks"
            actions={
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/tasks')}>
                All Tasks &#8594;
              </Button>
            }
          >
            {recentTasks.length === 0 ? (
              <div className="text-muted" style={{ padding: '16px 0', textAlign: 'center' }}>
                No tasks assigned yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {recentTasks.map((task) => {
                  const pct = Number(task.progress_percentage || 0);
                  return (
                    <div
                      key={task.id}
                      onClick={() => navigate(`/student/tasks/${task.id}`)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        padding: '12px 14px',
                        borderRadius: 8,
                        background: task.status === 'needs_correction' ? '#fff7ed' : '#f8fafc',
                        border: task.status === 'needs_correction' ? '1px solid #fdba74' : '1px solid #e2e8f0',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {task.title}
                        </div>
                        <div style={{ fontSize: '12px', color: '#475569', marginTop: 2 }}>{task.company_name}</div>
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: 2 }}>
                          {task.location}{task.dispatch_date ? ` \u00b7 Dispatched ${task.dispatch_date}` : ''}
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 6 }}>
                          <div style={{ flex: 1, height: 5, background: '#e2e8f0', borderRadius: 99, overflow: 'hidden', maxWidth: 120 }}>
                            <div style={{ width: `${pct}%`, height: '100%', background: pct >= 100 ? '#16a34a' : '#2563eb' }} />
                          </div>
                          <span style={{ fontSize: '11px', fontWeight: 600, color: '#475569' }}>{pct}%</span>
                        </div>
                      </div>
                      <span className={`badge ${taskBadgeClass(task.status)}`} style={{ whiteSpace: 'nowrap' }}>
                        {formatTaskStatus(task.status)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card
            title="Recent Expense Claims"
            actions={
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/receipts')}>
                All Claims &#8594;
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
                      gap: 12,
                      padding: '12px 14px',
                      borderRadius: 8,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {rec.title}
                      </div>
                      <div style={{ fontSize: '12px', color: '#64748b', marginTop: 2 }}>
                        {rec.task_title} &#183; {formatDate(rec.expense_date)}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <div style={{ fontWeight: 700, fontSize: '13.5px', color: '#0f172a' }}>RM {rec.amount}</div>
                      <span className={`badge ${rec.status === 'paid' ? 'badge-green' : rec.status === 'approved' ? 'badge-blue' : rec.status === 'rejected' ? 'badge-red' : 'badge-orange'}`} style={{ textTransform: 'capitalize', fontSize: '11px' }}>
                        {rec.status}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* Compact Job Board Link */}
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <strong style={{ fontSize: '14.5px', color: '#0f172a' }}>Explore Other TVET Vacancies</strong>
              <p className="text-muted" style={{ margin: '2px 0 0', fontSize: '12.5px' }}>
                Browse open roles or check your past job applications anytime.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/applications')}>
                My Applications
              </Button>
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/jobs')}>
                Browse Job Board &#8594;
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
  const hasProfileSkills = Boolean(overview.has_profile_skills);
  const studentName = user?.name || overview.student_name || data.student_name || 'Student';
  const isJustRegistered = typeof window !== 'undefined' && sessionStorage.getItem('just_registered') === '1';
  const topApplications = (recent_applications || []).slice(0, 3);
  const topRecommendedJobs = (recommended_jobs || []).slice(0, 3);

  const formatAppStatus = (status) => {
    if (status === 'pending') return 'Under Review';
    return String(status || '')
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase());
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Welcome & Getting Started */}
      <Card>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: '#0f172a' }}>
                {isJustRegistered ? 'Welcome' : 'Welcome back'}, {studentName}
              </h2>
              <p className="text-muted" style={{ margin: '4px 0 0', fontSize: '13px' }}>
                Follow these 3 quick steps to get noticed by verified TVET employers.
              </p>
            </div>
            <Button size="sm" variant="primary" onClick={() => navigate('/student/jobs')}>
              Browse Job Board &#8594;
            </Button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
              gap: 12,
              paddingTop: 12,
              borderTop: '1px solid #f1f5f9',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px', borderRadius: 8, background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
              <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#16a34a', color: '#fff', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>&#10003;</span>
              <div>
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#166534' }}>1. Account Verified</div>
                <div style={{ fontSize: '11.5px', color: '#15803d' }}>Ready to apply</div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px', borderRadius: 8, background: hasProfileSkills ? '#f0fdf4' : '#f8fafc', border: `1px solid ${hasProfileSkills ? '#bbf7d0' : '#e2e8f0'}` }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 22, height: 22, borderRadius: '50%', background: hasProfileSkills ? '#16a34a' : '#cbd5e1', color: '#fff', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {hasProfileSkills ? <>&#10003;</> : '2'}
                </span>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>2. Complete Profile &amp; Skills</div>
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                    {hasProfileSkills ? 'Skills added' : 'Add skills for better matches'}
                  </div>
                </div>
              </div>
              {!hasProfileSkills && (
                <Button size="sm" variant="secondary" onClick={() => navigate('/student/profile')}>
                  Go to Profile &#8594;
                </Button>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '10px 12px', borderRadius: 8, background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ width: 22, height: 22, borderRadius: '50%', background: '#2563eb', color: '#fff', fontSize: 12, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>3</span>
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>3. Explore &amp; Apply on Job Board</div>
                  <div style={{ fontSize: '11.5px', color: '#64748b' }}>Apply &amp; complete SkillCam if required</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </Card>

      {/* Top 3 KPI Summary Cards */}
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

      {/* Middle 2-Column Layout: Left 60% Applications + Right 40% Recommended Roles */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
          gap: 20,
          alignItems: 'start',
        }}
      >
        <div>
          <Card
            title="My Applications & Next Steps"
            actions={
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/applications')}>
                View All &#8594;
              </Button>
            }
          >
            {topApplications.length === 0 ? (
              <div className="empty-state" style={{ padding: '24px 12px', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
                <span>You haven&apos;t applied to any jobs yet. Browse the Job Board to get started!</span>
                <Button size="sm" variant="primary" onClick={() => navigate('/student/jobs')}>
                  Browse Job Board &#8594;
                </Button>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {topApplications.map((app) => {
                  const needsAssessment =
                    app.status === 'pending' &&
                    Boolean(
                      app.needs_assessment ||
                        app.has_pending_assessment ||
                        (app.has_assessment && !app.assessment_complete)
                    );

                  return (
                    <div
                      key={app.id}
                      onClick={() => navigate(`/student/applications/${app.id}`)}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: 10,
                        padding: '12px 14px',
                        borderRadius: 8,
                        background: '#f8fafc',
                        border: '1px solid #e2e8f0',
                        cursor: 'pointer',
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{app.job_title}</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>
                          {app.company_name} &#183; {app.applied_at}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        {needsAssessment ? (
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/student/applications/${app.id}/assessment`);
                            }}
                          >
                            Complete Visual Assessment &#8594;
                          </Button>
                        ) : (
                          <span className="badge badge-blue">{formatAppStatus(app.status)}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        <div>
          <Card
            title={hasProfileSkills ? 'Recommended Roles' : 'Popular Roles'}
            actions={
              <Button size="sm" variant="secondary" onClick={() => navigate('/student/jobs')}>
                Full Job Board &#8594;
              </Button>
            }
          >
            {topRecommendedJobs.length === 0 ? (
              <div className="empty-state" style={{ padding: '24px 12px' }}>
                No recommended roles right now. Check the Full Job Board for all openings.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {topRecommendedJobs.map((job) => (
                  <div
                    key={job.id}
                    onClick={() => navigate(`/student/jobs/${job.id}`)}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                      padding: '12px 14px',
                      borderRadius: 8,
                      background: '#f8fafc',
                      border: '1px solid #e2e8f0',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 600, fontSize: '14px', color: '#0f172a' }}>{job.title}</div>
                      <div style={{ fontSize: '12px', color: '#64748b' }}>
                        {job.company_name}
                        {job.salary_min || job.salary_max
                          ? ` · RM ${job.salary_min ?? 0}–${job.salary_max ?? 0}`
                          : ''}
                      </div>
                    </div>
                    <span style={{ fontSize: '14px', color: '#2563eb', fontWeight: 600 }}>&#8594;</span>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
