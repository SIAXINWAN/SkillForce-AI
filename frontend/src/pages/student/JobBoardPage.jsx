import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { EMPLOYMENT_TYPES } from '../../utils/options';
import { Alert, Badge, Button, Card, Input, PageHeader, Pagination, Select, Table } from '../../components/ui';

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

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);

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

  const columns = [
    {
      key: 'title',
      header: 'Job',
      render: (row) => (
        <button
          type="button"
          onClick={(event) => {
            event.stopPropagation();
            navigate(`/student/jobs/${row.id}`);
          }}
          style={{ border: 0, padding: 0, background: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontWeight: 600 }}
        >
          {row.title}
        </button>
      ),
    },
    { key: 'company', header: 'Company', render: (row) => row.company?.name || '-' },
    { key: 'location', header: 'Location' },
    { key: 'employment_type', header: 'Type', render: (row) => row.employment_type.replace('_', ' ') },
    { key: 'has_applied', header: 'Application', render: (row) => row.has_applied ? <Badge status="approved" /> : <span className="text-muted">Not applied</span> },
  ];

  return (
    <>
      <PageHeader title="Job Board" />
      <Alert>{error}</Alert>
      <Card>
        <form className="filter-bar" onSubmit={submitSearch}>
          <Input name="search" placeholder="Search title or location" value={search} onChange={(event) => setSearch(event.target.value)} />
          <Select name="employment_type" value={filters.employment_type} onChange={changeType}
            options={[{ value: '', label: 'All employment types' }, ...EMPLOYMENT_TYPES]} />
          <Button type="submit">Search</Button>
        </form>
        {loading ? <div className="empty-state">Loading...</div> : (
          <Table
            columns={columns}
            rows={rows}
            emptyText="No open jobs found"
            onRowClick={(row) => navigate(`/student/jobs/${row.id}`)}
          />
        )}
        <Pagination pagination={pagination} onPageChange={(nextPage) => { setLoading(true); setPage(nextPage); }} />
      </Card>
    </>
  );
}
