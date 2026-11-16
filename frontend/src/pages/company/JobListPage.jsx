import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import usePagedList from '../../hooks/usePagedList';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import { EMPLOYMENT_TYPES, JOB_STATUSES, labelOf } from '../../utils/options';
import {
  Alert, Badge, Button, Card, Input, Modal, PageHeader, Pagination, Select, Table,
} from '../../components/ui';

const STATUS_FILTER = [{ value: '', label: 'All statuses' }, ...JOB_STATUSES];

export default function JobListPage() {
  const navigate = useNavigate();
  const [searchText, setSearchText] = useState('');
  const [notice, setNotice] = useState('');
  const [mutationError, setMutationError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const { items: rows, pagination, filters, loading, error: queryError, updateFilters, changePage, reload } = usePagedList(
    '/company/jobs',
    { search: '', status: '' }
  );

  // Set loading in event handlers (not inside the effect)
  const applySearch = (e) => {
    e.preventDefault();
    updateFilters({ search: searchText });
  };

  const changeStatus = (e) => {
    updateFilters({ status: e.target.value });
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await client.delete(`/company/jobs/${toDelete.id}`);
      setNotice('Job vacancy deleted.');
      await reload();
    } catch (err) {
      setNotice('');
      setMutationError(parseApiError(err).message);
    } finally {
      setToDelete(null);
      setDeleting(false);
    }
  };

  const columns = [
    { key: 'title', header: 'Title' },
    { key: 'employment_type', header: 'Type', render: (r) => labelOf(EMPLOYMENT_TYPES, r.employment_type) },
    { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
    { key: 'closing_date', header: 'Closing Date', render: (r) => formatDate(r.closing_date) },
    {
      key: 'applications_count',
      header: 'Applicants',
      render: (r) => (
        <Button
          size="sm"
          variant="secondary"
          onClick={() => navigate(`/company/jobs/${r.id}/applications`)}
          title="View applicants for this job"
        >
          {r.applications_count ?? 0} Applicants ↗
        </Button>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="sm" onClick={() => navigate(`/company/jobs/${r.id}/edit`)}>Edit</Button>
          <Button size="sm" onClick={() => navigate(`/company/jobs/${r.id}/applications`)}>Applicants</Button>
          <Button size="sm" variant="danger" onClick={() => setToDelete(r)}>Delete</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Job Vacancies"
        action={<Button variant="primary" onClick={() => navigate('/company/jobs/new')}>+ New Job</Button>}
      />
      <Alert type="success">{notice}</Alert>
      <Alert>{mutationError || queryError}</Alert>

      <Card>
        <form className="filter-bar" onSubmit={applySearch}>
          <Input name="search" placeholder="Search by title" value={searchText}
            onChange={(e) => setSearchText(e.target.value)} />
          <Select name="status" value={filters.status} onChange={changeStatus} options={STATUS_FILTER} />
          <Button type="submit">Search</Button>
        </form>

        {loading ? (
          <div className="empty-state">Loading...</div>
        ) : (
          <Table columns={columns} rows={rows} emptyText="No job vacancies found" />
        )}
        <Pagination pagination={pagination} onPageChange={changePage} />
      </Card>

      {toDelete && (
        <Modal
          title="Delete job vacancy"
          confirmText="Delete"
          confirmVariant="danger"
          busy={deleting}
          onClose={() => setToDelete(null)}
          onConfirm={confirmDelete}
        >
          Are you sure you want to delete "{toDelete.title}"? This cannot be undone.
        </Modal>
      )}
    </>
  );
}