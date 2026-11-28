import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import usePagedList from '../../hooks/usePagedList';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { EMPLOYMENT_TYPES } from '../../utils/options';
import { formatSalaryRange } from '../../utils/salary';
import { collectSuggestions } from '../../utils/suggestions';
import { Alert, Button, Card, Input, PageHeader, Pagination, Select } from '../../components/ui';

export default function JobBoardPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [minSalary, setMinSalary] = useState('');
  const [maxSalary, setMaxSalary] = useState('');
  const [knownJobs, setKnownJobs] = useState([]);
  const debouncedSearch = useDebouncedValue(search, 250);
  const debouncedMinSalary = useDebouncedValue(minSalary, 300);
  const debouncedMaxSalary = useDebouncedValue(maxSalary, 300);
  const isFirstRun = useRef(true);

  const { items: rows, pagination, filters, loading, error, updateFilters, changePage } = usePagedList(
    '/student/jobs',
    { search: '', employment_type: '', min_salary: '', max_salary: '' }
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

  const clearFilters = () => {
    setSearch('');
    setMinSalary('');
    setMaxSalary('');
    updateFilters({ search: '', employment_type: '', min_salary: '', max_salary: '' });
  };

  return (
    <>
      <PageHeader title="Job Board" />
      <Alert>{error}</Alert>
      <Card>
        <form className="filter-bar" style={{ flexWrap: 'wrap' }} onSubmit={submitSearch}>
          <Input
            name="search"
            placeholder="Search title or location"
            value={search}
            suggestions={jobSuggestions}
            onSelectSuggestion={(val) => {
              setSearch(val);
              updateFilters({ search: val });
            }}
            onChange={(event) => setSearch(event.target.value)}
            style={{ minWidth: 180 }}
          />
          <Select
            name="employment_type"
            value={filters.employment_type}
            onChange={changeType}
            options={[{ value: '', label: 'All employment types' }, ...EMPLOYMENT_TYPES]}
          />
          <Input
            name="min_salary"
            type="number"
            min="0"
            max={maxSalary || undefined}
            step="100"
            placeholder="Min Salary (RM)"
            value={minSalary}
            onChange={(event) => setMinSalary(event.target.value)}
            style={{ minWidth: 130 }}
          />
          <Input
            name="max_salary"
            type="number"
            min={minSalary || '0'}
            step="100"
            placeholder="Max Salary (RM)"
            value={maxSalary}
            onChange={(event) => setMaxSalary(event.target.value)}
            style={{ minWidth: 130 }}
          />
          <Button type="submit" variant="primary">Search</Button>
          {(filters.search || filters.employment_type || filters.min_salary || filters.max_salary) && (
            <Button type="button" variant="secondary" onClick={clearFilters}>Clear</Button>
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
                onClick={() => navigate(`/student/jobs/${row.id}`)}
              >
                <div className="job-card-header">
                  <span className="job-card-type">
                    {row.employment_type === 'contract' && row.contract_duration
                      ? `Contract (${row.contract_duration} months)`
                      : row.employment_type.replace('_', ' ')}
                  </span>
                  {row.has_applied ? <span className="job-card-status applied">Applied</span> : <span className="job-card-status open">Open</span>}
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
                  <span>{row.has_applied ? 'View details' : 'Apply now'}</span>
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
