import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import usePagedList from '../../hooks/usePagedList';
import { EMPLOYMENT_TYPES } from '../../utils/options';
import { formatSalaryRange, SALARY_FILTER_OPTIONS } from '../../utils/salary';
import { Alert, Button, Card, Input, PageHeader, Pagination, Select } from '../../components/ui';

export default function JobBoardPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { items: rows, pagination, filters, loading, error, updateFilters, changePage } = usePagedList(
    '/student/jobs',
    { search: '', employment_type: '', min_salary: '' }
  );

  const submitSearch = (event) => {
    event.preventDefault();
    updateFilters({ search });
  };

  const changeType = (event) => {
    updateFilters({ employment_type: event.target.value });
  };

  const changeMinSalary = (event) => {
    updateFilters({ min_salary: event.target.value });
  };

  const clearFilters = () => {
    setSearch('');
    updateFilters({ search: '', employment_type: '', min_salary: '' });
  };

  return (
    <>
      <PageHeader title="Job Board" />
      <Alert>{error}</Alert>
      <Card>
        <form className="filter-bar" onSubmit={submitSearch}>
          <Input name="search" placeholder="Search title or location" value={search} onChange={(event) => setSearch(event.target.value)} />
          <Select name="employment_type" value={filters.employment_type} onChange={changeType}
            options={[{ value: '', label: 'All employment types' }, ...EMPLOYMENT_TYPES]} />
          <Select name="min_salary" value={filters.min_salary} onChange={changeMinSalary}
            options={SALARY_FILTER_OPTIONS} />
          <Button type="submit" variant="primary">Search</Button>
          {(filters.search || filters.employment_type || filters.min_salary) && (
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
