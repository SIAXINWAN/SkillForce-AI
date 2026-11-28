import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import usePagedList from '../../hooks/usePagedList';
import { EMPLOYMENT_TYPES } from '../../utils/options';
import { formatSalaryRange } from '../../utils/salary';
import { Alert, Button, Card, Input, PageHeader, Pagination, Select } from '../../components/ui';

export default function JobBoardPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [minSalary, setMinSalary] = useState('');
  const [maxSalary, setMaxSalary] = useState('');
  const { items: rows, pagination, filters, loading, error, updateFilters, changePage } = usePagedList(
    '/student/jobs',
    { search: '', employment_type: '', min_salary: '', max_salary: '' }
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
