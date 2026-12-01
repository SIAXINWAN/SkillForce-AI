import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import usePagedList from '../../hooks/usePagedList';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { APPLICATION_STATUSES } from '../../utils/options';
import { formatDate } from '../../utils/format';
import { collectSuggestions } from '../../utils/suggestions';
import { Alert, Badge, Card, Input, PageHeader, Pagination, Select, Table } from '../../components/ui';

export default function ApplicantListPage() {
  const { id } = useParams(); const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [knownRows, setKnownRows] = useState([]);
  const debouncedSearch = useDebouncedValue(search, 120);
  const isFirstRun = useRef(true);
  const { items: rows, pagination, filters, loading, error, updateFilters, changePage } = usePagedList(
    `/company/jobs/${id}/applications`,
    { search: '', status: '' }
  );

  useEffect(() => {
    if (rows.length > 0) {
      setKnownRows((prev) => {
        const map = new Map(prev.map((r) => [r.id, r]));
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
    updateFilters({ search: debouncedSearch });
  }, [debouncedSearch]);

  const suggestions = useMemo(
    () => collectSuggestions(knownRows, [(r) => r.student?.name]),
    [knownRows]
  );

  return (
    <>
      <PageHeader title="Job Applicants" />
      <Alert>{error}</Alert>
      <Card>
        <form className="filter-bar" onSubmit={(event) => { event.preventDefault(); updateFilters({ search }); }}>
          <Input
            placeholder="Search student name"
            value={search}
            suggestions={suggestions}
            onSelectSuggestion={(val) => {
              setSearch(val);
              updateFilters({ search: val });
            }}
            onChange={(event) => setSearch(event.target.value)}
          />
          <Select value={filters.status} onChange={(event) => updateFilters({ status: event.target.value })} options={[{ value: '', label: 'All statuses' }, ...APPLICATION_STATUSES]} />
          <button type="submit" className="btn">Search</button>
        </form>
        {loading ? <div className="empty-state">Loading applicants...</div> : <Table columns={[
          { key: 'student', header: 'Student', sortType: 'string', sortValue: (row) => row.student?.name, render: (row) => row.student?.name || '-' },
          { key: 'programme', header: 'Institution / Programme', render: (row) => `${row.student?.institution || '-'} / ${row.student?.programme || '-'}` },
          {
            key: 'qualification_status',
            header: 'Required assessments',
            render: (row) => ({
              qualified: 'Passed',
              pending: 'Pending',
              not_qualified: 'Not qualified',
            }[row.qualification_status] || 'Pending'),
          },
          { key: 'job_match_percent', header: 'Visual Match', sortType: 'number', render: (row) => row.job_match_percent ?? '-' },
          { key: 'created_at', header: 'Applied Date', sortType: 'date', render: (row) => formatDate(row.created_at) },
          { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
        ]} rows={rows} emptyText="No applicants found" onRowClick={(row) => navigate(`/company/applications/${row.id}`)} />}
        <Pagination pagination={pagination} onPageChange={changePage} label="applications" />
      </Card>
    </>
  );
}
