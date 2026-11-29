import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import usePagedList from '../../hooks/usePagedList';
import { APPLICATION_STATUSES } from '../../utils/options';
import { Alert, Badge, Card, PageHeader, Pagination, Select, Table } from '../../components/ui';

export default function ApplicationListPage() {
  const navigate = useNavigate();
  const [status, setStatus] = useState('');
  const { items: rows, pagination, loading, error, updateFilters, changePage } = usePagedList(
    '/student/applications',
    { status }
  );
  return (
    <>
      <PageHeader title="My Applications" />
      <Alert>{error}</Alert>
      <Card>
        <Select label="Status" value={status} onChange={(event) => { setStatus(event.target.value); updateFilters({ status: event.target.value }); }}
          options={[{ value: '', label: 'All statuses' }, ...APPLICATION_STATUSES]} />
        {loading ? <div className="empty-state">Loading...</div> : (
          <Table columns={[
            {
              key: 'job',
              header: 'Job',
              render: (row) => (
                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    navigate(`/student/applications/${row.id}`);
                  }}
                  style={{ border: 0, padding: 0, background: 'none', color: 'var(--color-primary)', cursor: 'pointer', fontWeight: 600, textAlign: 'left' }}
                >
                  {row.job?.title || '-'}
                </button>
              ),
            },
            { key: 'company', header: 'Company', render: (row) => row.job?.company_name || '-' },
            { key: 'status', header: 'Status', render: (row) => <Badge status={row.status} /> },
            { key: 'created_at', header: 'Applied', render: (row) => row.created_at ? new Date(row.created_at).toLocaleDateString('en-US') : '-' },
          ]}
          rows={rows}
          emptyText="You have not applied for any jobs yet"
          onRowClick={(row) => navigate(`/student/applications/${row.id}`)}
        />
        )}
        <Pagination pagination={pagination} onPageChange={changePage} />
      </Card>
    </>
  );
}
