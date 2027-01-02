import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import usePagedList from '../../hooks/usePagedList';
import { APPLICATION_STATUSES } from '../../utils/options';
import { formatDate } from '../../utils/format';
import { collectSuggestions } from '../../utils/suggestions';
import { Alert, Badge, Card, InfoButton, PageHeader, Pagination, Table, TableFilterBar } from '../../components/ui';

export default function ApplicantListPage() {
  const { id } = useParams(); const navigate = useNavigate();
  const [knownRows, setKnownRows] = useState([]);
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

  const suggestions = useMemo(
    () => collectSuggestions(knownRows, [(r) => r.student?.name]),
    [knownRows]
  );

  return (
    <>
      <PageHeader title="Job Applicants" />
      <Alert>{error}</Alert>
      <Card>
        <TableFilterBar
          searchValue={filters.search}
          searchPlaceholder="Search candidates"
          searchSuggestions={suggestions}
          onSearchChange={(value) => updateFilters({ search: value })}
          onSelectSuggestion={(value) => updateFilters({ search: value })}
          filters={[{ name: 'status', value: filters.status, options: [{ value: '', label: 'All statuses' }, ...APPLICATION_STATUSES], placeholder: 'Application status', onChange: (value) => updateFilters({ status: value }) }]}
        />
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
          { key: 'job_match_percent', header: 'Visual Match', sortType: 'number', render: (row) => <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><strong style={{ color: row.required_assessment_failure ? '#dc2626' : undefined }}>{row.job_match_percent !== null ? `${row.job_match_percent}%` : '-'}</strong>{row.required_assessment_failure && <InfoButton title="Required assessment not passed"><p style={{ margin: '0 0 8px', color: '#334155', fontWeight: 600 }}>{row.required_assessment_failure.module_name} was not passed.</p><p style={{ margin: 0, color: '#64748b' }}>{row.required_assessment_failure.reason}</p></InfoButton>}</span> },
          { key: 'created_at', header: 'Applied Date', sortType: 'date', render: (row) => formatDate(row.created_at) },
          { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
        ]} rows={rows} emptyText="No applicants found" onRowClick={(row) => navigate(`/company/applications/${row.id}`)} />}
        <Pagination pagination={pagination} onPageChange={changePage} label="applications" />
      </Card>
    </>
  );
}
