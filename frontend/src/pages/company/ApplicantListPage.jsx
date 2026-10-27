import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { APPLICATION_STATUSES } from '../../utils/options';
import { Alert, Badge, Card, Input, PageHeader, Pagination, Select, Table } from '../../components/ui';

export default function ApplicantListPage() {
  const { id } = useParams(); const navigate = useNavigate();
  const [rows, setRows] = useState([]); const [pagination, setPagination] = useState(null);
  const [filters, setFilters] = useState({ search: '', status: '' }); const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await client.get(`/company/jobs/${id}/applications`, { params: filters });
      setRows(res.data.data.items);
      setPagination(res.data.data.pagination);
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [id, filters]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { load(); }, [load]);
  return (
    <>
      <PageHeader title="Job Applicants" />
      <Alert>{error}</Alert>
      <Card>
        <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); setLoading(true); setFilters((current) => ({ ...current, search })); }}>
          <Input placeholder="Search student name" value={search} onChange={(event) => setSearch(event.target.value)} />
          <Select value={filters.status} onChange={(event) => { setLoading(true); setFilters((current) => ({ ...current, status: event.target.value })); }} options={[{ value: '', label: 'All statuses' }, ...APPLICATION_STATUSES]} />
          <button type="submit" className="btn">Search</button>
        </form>
        {loading ? <div className="empty-state">Loading applicants...</div> : <Table columns={[
          { key: 'student', header: 'Student', render: (row) => row.student?.name || '-' },
          { key: 'programme', header: 'Institution / Programme', render: (row) => `${row.student?.institution || '-'} / ${row.student?.programme || '-'}` },
          { key: 'job_match_percent', header: 'Job Match %', render: (row) => row.job_match_percent ?? '-' },
          { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
        ]} rows={rows} emptyText="No applicants found" onRowClick={(row) => navigate(`/company/applications/${row.id}`)} />}
        <Pagination pagination={pagination} onPageChange={(page) => { setLoading(true); setFilters((current) => ({ ...current, page })); }} />
      </Card>
    </>
  );
}
