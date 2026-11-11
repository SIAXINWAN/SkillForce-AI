import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { EMPLOYMENT_TYPES } from '../../utils/options';
import { Alert, Button, Card, Input, PageHeader, Pagination, Select } from '../../components/ui';

export default function JobBoardPage() {
  const navigate = useNavigate();
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [filters, setFilters] = useState({ search: '', employment_type: '' });
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await client.get('/student/jobs', { params: { ...filters, page } });
      setRows(res.data.data.items);
      setPagination(res.data.data.pagination);
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    load();
  }, [load]);

  const submitSearch = (event) => {
    event.preventDefault();
    setLoading(true);
    setPage(1);
    setFilters((current) => ({ ...current, search }));
  };

  const changeType = (event) => {
    setLoading(true);
    setPage(1);
    setFilters((current) => ({ ...current, employment_type: event.target.value }));
  };

  return (
    <>
      <PageHeader title="Job Board" />
      <Alert>{error}</Alert>
      <Card>
        <form className="filter-bar" onSubmit={submitSearch}>
          <Input
            name="search"
            placeholder="Search title or location"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select
            name="employment_type"
            value={filters.employment_type}
            onChange={changeType}
            options={[{ value: '', label: 'All employment types' }, ...EMPLOYMENT_TYPES]}
          />
          <Button type="submit">Search</Button>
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
                  <span className="job-card-type">{row.employment_type.replace('_', ' ')}</span>
                  {row.has_applied ? (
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

                <div className="job-card-footer">
                  <span>{row.has_applied ? 'View details' : 'Apply now'}</span>
                  <span aria-hidden="true">→</span>
                </div>
              </button>
            ))}
          </div>
        )}

        <Pagination pagination={pagination} onPageChange={(nextPage) => { setLoading(true); setPage(nextPage); }} />
      </Card>
    </>
  );
}
