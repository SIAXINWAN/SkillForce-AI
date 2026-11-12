import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import usePagedList from '../../hooks/usePagedList';
import { APPLICATION_STATUSES } from '../../utils/options';
import { Alert, Badge, Card, Input, PageHeader, Pagination, Select, Table } from '../../components/ui';

export default function ApplicantListPage() {
  const { id } = useParams(); const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const { items: rows, pagination, filters, loading, error, updateFilters, changePage } = usePagedList(
    `/company/jobs/${id}/applications`,
    { search: '', status: '' }
  );
  return (
    <>
      <PageHeader title="Job Applicants" />
      <Alert>{error}</Alert>
      <Card>
        <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); updateFilters({ search }); }}>
          <Input placeholder="Search student name" value={search} onChange={(event) => setSearch(event.target.value)} />
          <Select value={filters.status} onChange={(event) => updateFilters({ status: event.target.value })} options={[{ value: '', label: 'All statuses' }, ...APPLICATION_STATUSES]} />
          <button type="submit" className="btn">Search</button>
        </form>
        {loading ? <div className="empty-state">Loading applicants...</div> : <Table columns={[
          { key: 'student', header: 'Student', render: (row) => row.student?.name || '-' },
          { key: 'programme', header: 'Institution / Programme', render: (row) => `${row.student?.institution || '-'} / ${row.student?.programme || '-'}` },
          { key: 'job_match_percent', header: 'Job Match %', render: (row) => row.job_match_percent ?? '-' },
          { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
        ]} rows={rows} emptyText="No applicants found" onRowClick={(row) => navigate(`/company/applications/${row.id}`)} />}
        <Pagination pagination={pagination} onPageChange={changePage} />
      </Card>
    </>
  );
}
