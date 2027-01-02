import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import usePagedList from '../../hooks/usePagedList';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { EMPLOYMENT_TYPES } from '../../utils/options';
import { MALAYSIA_STATES } from '../../utils/malaysiaLocations';
import { formatSalaryRange } from '../../utils/salary';
import { collectSuggestions } from '../../utils/suggestions';
import { Alert, Button, Card, Input, PageHeader, Pagination, Select } from '../../components/ui';
import { preloadStudentRoute } from '../../utils/preloadStudentRoute';
import { studentJobQuery } from '../../queries/navigationQueries';

export default function JobBoardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [minSalary, setMinSalary] = useState('');
  const [maxSalary, setMaxSalary] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [knownJobs, setKnownJobs] = useState([]);
  const debouncedSearch = useDebouncedValue(search, 120);
  const debouncedMinSalary = useDebouncedValue(minSalary, 180);
  const debouncedMaxSalary = useDebouncedValue(maxSalary, 180);
  const isFirstRun = useRef(true);

  const { items: rows, pagination, filters, loading, error, updateFilters, changePage } = usePagedList(
    '/student/jobs',
    { search: '', employment_type: '', location: '', min_salary: '', max_salary: '', hide_applied: '' }
  );

  useEffect(() => {
    if (rows.length > 0) {
      setKnownJobs((prev) => {
        const map = new Map(prev.map((j) => [j.id, j]));
        rows.forEach((r) => map.set(r.id, r));
        return Array.from(map.values());
      });
    }
  }, [rows]);

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    updateFilters({
      search: debouncedSearch,
      min_salary: debouncedMinSalary,
      max_salary: debouncedMaxSalary,
    });
  }, [debouncedSearch, debouncedMinSalary, debouncedMaxSalary]);

  const jobSuggestions = useMemo(
    () => collectSuggestions(knownJobs, [(j) => j.title, (j) => j.location, (j) => j.company?.name]),
    [knownJobs]
  );

  const submitSearch = (event) => {
    event.preventDefault();
    updateFilters({ search, min_salary: minSalary, max_salary: maxSalary });
  };

  const changeType = (event) => {
    updateFilters({ employment_type: event.target.value });
  };

  const changeLocation = (event) => {
    updateFilters({ location: event.target.value });
  };

  const toggleHideApplied = (event) => {
    updateFilters({ hide_applied: event.target.checked ? '1' : '' });
  };

  const clearFilters = () => {
    setSearch('');
    setMinSalary('');
    setMaxSalary('');
    updateFilters({ search: '', employment_type: '', location: '', min_salary: '', max_salary: '', hide_applied: '' });
  };

  const prefetchJob = (row) => {
    Promise.all([
      preloadStudentRoute('/student/jobs/:id'),
      queryClient.prefetchQuery(studentJobQuery(row.id)),
    ]).catch((prefetchError) => {
      console.error(`Job prefetch failed for ${row.id}`, prefetchError);
    });
  };

  const activeExtraFilterCount = [
    filters.employment_type,
    filters.location,
    filters.min_salary,
    filters.max_salary,
  ].filter(Boolean).length;

  return (
    <>
      <PageHeader title="Job Board" />
      <Alert>{error}</Alert>
      <Card>
        <form onSubmit={submitSearch} style={{ marginBottom: 'var(--space-3)' }}>
          <div className="filter-bar" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center', marginBottom: 0 }}>
            <Input
              name="search"
              placeholder="Search job title, area, or company..."
              value={search}
              suggestions={jobSuggestions}
              onSelectSuggestion={(val) => {
                setSearch(val);
                updateFilters({ search: val });
              }}
              onChange={(event) => setSearch(event.target.value)}
              style={{ height: 38, minWidth: 200 }}
            />

            <Button
              type="button"
              variant={showFilters || activeExtraFilterCount > 0 ? 'primary' : 'secondary'}
              onClick={() => setShowFilters((prev) => !prev)}
              style={{ height: 38 }}
            >
              {activeExtraFilterCount > 0 ? `Filters (${activeExtraFilterCount})` : 'Filters'} {showFilters ? '▲' : '▼'}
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
                borderColor: filters.hide_applied ? '#2563eb' : '#cbd5e1',
                background: filters.hide_applied ? '#eff6ff' : '#ffffff',
                color: filters.hide_applied ? '#1d4ed8' : '#334155',
                fontSize: '13px',
                fontWeight: 600,
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              <input
                type="checkbox"
                checked={Boolean(filters.hide_applied)}
                onChange={toggleHideApplied}
                style={{ cursor: 'pointer' }}
              />
              Hide Applied
            </label>

            {(activeExtraFilterCount > 0 || filters.hide_applied) && (
              <button type="button" className="table-filter-reset" onClick={clearFilters}>Reset</button>
            )}
          </div>

          {showFilters && (
            <div
              className="job-filters-grid"
              style={{
                marginTop: 12,
                padding: 14,
                borderRadius: 10,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
              }}
            >
              <Select
                label="Employment Type"
                name="employment_type"
                value={filters.employment_type}
                onChange={changeType}
                options={[{ value: '', label: 'All employment types' }, ...EMPLOYMENT_TYPES]}
              />
              <Select
                label="State (Malaysia)"
                name="location"
                value={filters.location}
                onChange={changeLocation}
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
                onChange={(event) => setMinSalary(event.target.value)}
              />
              <Input
                label="Max Salary (RM)"
                name="max_salary"
                type="number"
                min={minSalary || '0'}
                step="100"
                placeholder="e.g. 3500"
                value={maxSalary}
                onChange={(event) => setMaxSalary(event.target.value)}
              />
            </div>
          )}
        </form>

        {loading ? (
          <div className="empty-state">Loading...</div>
        ) : rows.length === 0 ? (
          <div className="empty-state">No open jobs found</div>
        ) : (
          <div className="job-board-grid">
            {rows.map((row) => (
              <button
                key={row.id}
                type="button"
                className="job-card"
                onMouseEnter={() => prefetchJob(row)}
                onFocus={() => prefetchJob(row)}
                onClick={() => navigate(`/student/jobs/${row.id}`)}
              >
                <div className="job-card-header">
                  <span className="job-card-type">
                    {row.employment_type === 'contract' && row.contract_duration
                      ? `Contract (${row.contract_duration} months)`
                      : row.employment_type.replace('_', ' ')}
                  </span>
                  {row.my_application_status === 'withdrawn' ? (
                    <span className="job-card-status open">Withdrawn · Apply again</span>
                  ) : row.my_application_status === 'hired' ? (
                    <span className="job-card-status hired">Hired</span>
                  ) : row.my_application_status === 'interviewing' ? (
                    <span className="job-card-status interviewing">Interviewing</span>
                  ) : row.my_application_status === 'shortlisted' ? (
                    <span className="job-card-status shortlisted">Shortlisted</span>
                  ) : row.my_application_status === 'rejected' ? (
                    <span className="job-card-status rejected">Not Selected</span>
                  ) : row.has_applied ? (
                    <span className="job-card-status applied">Applied</span>
                  ) : (
                    <span className="job-card-status open">Open</span>
                  )}
                </div>

                <h3>{row.title}</h3>

                <div className="job-card-meta">
                  <span className="job-card-label">Company</span>
                  <strong>{row.company?.name || '-'}</strong>
                </div>

                <div className="job-card-meta">
                  <span className="job-card-label">Location</span>
                  <strong>{row.location || '-'}</strong>
                </div>

                <div className="job-card-meta">
                  <span className="job-card-label">Salary</span>
                  <strong style={{ color: '#047857' }}>{formatSalaryRange(row.salary_min, row.salary_max)}</strong>
                </div>

                <div className="job-card-footer">
                  <span>{row.my_application_status === 'withdrawn' ? 'Apply again' : row.has_applied ? 'View details' : 'Apply now'}</span>
                  <span aria-hidden="true">→</span>
                </div>
              </button>
            ))}
          </div>
        )}

        <Pagination pagination={pagination} onPageChange={changePage} />
      </Card>
    </>
  );
}
