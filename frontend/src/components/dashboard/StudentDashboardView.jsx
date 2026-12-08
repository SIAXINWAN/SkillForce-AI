import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
              <span style={{ fontSize: '18px' }}>⚠️</span>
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
              Review Tasks →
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
              {worker_stats.tasks.completed} Approved · {worker_stats.tasks.submitted} Under Review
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
              {worker_stats.receipts.pending} Pending · {worker_stats.receipts.paid} Paid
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
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: 2 }}>
                          {task.location}{task.dispatch_date ? ` · Dispatched ${task.dispatch_date}` : ''}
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
                        {rec.task_title} · {formatDate(rec.expense_date)}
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
  const hasProfileSkills = Boolean(overview.has_profile_skills);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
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

      {/* Prompt to add skills if profile skills are empty */}
      {!hasProfileSkills && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            padding: '12px 16px',
            borderRadius: 10,
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
          }}
        >
          <div style={{ fontSize: '13px', color: '#1e3a8a' }}>
            <strong>Tip:</strong> Add your skills and programme in <strong>My Profile</strong> to get personalized job recommendations.
          </div>
          <Button size="sm" variant="secondary" onClick={() => navigate('/student/profile')}>
            Update Profile →
          </Button>
        </div>
      )}

      {/* JobStreet-Style Hero Search & Recommended Jobs Feed */}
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
              <h2 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>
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

          <form onSubmit={handleJobSearch}>
            <div className="filter-bar" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 0 }}>
              <Input
                name="search"
                placeholder="Search job title, skill, or location..."
                value={searchTerm}
                suggestions={jobSuggestions}
                onSelectSuggestion={(val) => setSearchTerm(val)}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ height: 38, minWidth: 200 }}
              />
              <Button
                type="button"
                variant={showFilters || employmentType || locationFilter || minSalary || maxSalary ? 'primary' : 'secondary'}
                onClick={() => setShowFilters((prev) => !prev)}
                style={{ height: 38 }}
              >
                {[employmentType, locationFilter, minSalary, maxSalary].filter(Boolean).length > 0
                  ? `Filters (${[employmentType, locationFilter, minSalary, maxSalary].filter(Boolean).length})`
                  : 'Filters'}{' '}
                {showFilters ? '▲' : '▼'}
              </Button>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '0 12px',
                  height: 38,
                  borderRadius: 8,
                  border: '1px solid',
                  borderColor: hideApplied ? '#2563eb' : '#cbd5e1',
                  background: hideApplied ? '#eff6ff' : '#ffffff',
                  color: hideApplied ? '#1d4ed8' : '#334155',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                <input
                  type="checkbox"
                  checked={hideApplied}
                  onChange={(e) => setHideApplied(e.target.checked)}
                  style={{ cursor: 'pointer' }}
                />
                Hide Applied
              </label>
              {searchResults !== null && (
                <Button type="button" variant="secondary" onClick={resetSearch} style={{ height: 38 }}>
                  Reset
                </Button>
              )}
            </div>

            {showFilters && (
              <div
                className="job-filters-grid"
                style={{
                  marginTop: 12,
                  padding: 14,
                  borderRadius: 10,
                  background: '#ffffff',
                  border: '1px solid #dbeafe',
                }}
              >
                <Select
                  label="Employment Type"
                  name="employment_type"
                  value={employmentType}
                  onChange={(e) => setEmploymentType(e.target.value)}
                  options={[{ value: '', label: 'All Employment Types' }, ...EMPLOYMENT_TYPES]}
                />
                <Select
                  label="State (Malaysia)"
                  name="location"
                  value={locationFilter}
                  onChange={(e) => setLocationFilter(e.target.value)}
                  options={[{ value: '', label: 'All States (Malaysia)' }, ...MALAYSIA_STATES.map((s) => ({ value: s, label: s }))]}
                />
                <Input
                  label="Min Salary (RM)"
                  name="min_salary"
                  type="number"
                  min="0"
                  max={maxSalary || undefined}
                  step="100"
                  placeholder="e.g. 1500"
                  value={minSalary}
                  onChange={(e) => setMinSalary(e.target.value)}
                />
                <Input
                  label="Max Salary (RM)"
                  name="max_salary"
                  type="number"
                  min={minSalary || '0'}
                  step="100"
                  placeholder="e.g. 3500"
                  value={maxSalary}
                  onChange={(e) => setMaxSalary(e.target.value)}
                />
              </div>
            )}
          </form>
        </div>

        {/* JobStreet-Style Job Cards Grid */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
          <strong style={{ fontSize: '15px', color: '#0f172a' }}>
            {searchResults !== null
              ? `Search Results (${displayedJobs.length})`
              : hasProfileSkills
              ? '✨ Recommended Jobs for Your Skills'
              : 'Open TVET Vacancies Ready for Application'}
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
                  <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                    {job.is_recommended && (
                      <span className="badge badge-purple" style={{ fontSize: '10.5px' }}>
                        Recommended
                      </span>
                    )}
                    {job.has_applied ? (
                      <span className="job-card-status applied">Applied ✓</span>
                    ) : (
                      <span className="job-card-status open">Open</span>
                    )}
                  </div>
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

                <div className="job-card-meta">
                  <span className="job-card-label">Salary</span>
                  <strong style={{ color: '#047857' }}>{formatSalaryRange(job.salary_min, job.salary_max)}</strong>
                </div>

                {job.matched_skills && job.matched_skills.length > 0 && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, marginTop: 6 }}>
                    {job.matched_skills.map((skill) => (
                      <span key={skill} className="badge badge-blue" style={{ fontSize: '10.5px' }}>
                        {skill}
                      </span>
                    ))}
                  </div>
                )}

                <div className="job-card-footer">
                  <span>{job.has_applied ? 'View application' : 'View & Apply now'}</span>
                  <span aria-hidden="true">→</span>
                </div>
              </button>
            ))}
          </div>
        )}
      </Card>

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
