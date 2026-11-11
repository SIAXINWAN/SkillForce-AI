import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [filters, setFilters] = useState({ search: '', status: '' });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await client.get('/company/jobs', { params: { ...filters, page } });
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
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  // Set loading in event handlers (not inside the effect)
  const applySearch = (e) => {
    e.preventDefault();
    setLoading(true);
    setPage(1);
    setFilters((f) => ({ ...f, search: searchText }));
  };

  const changeStatus = (e) => {
    setLoading(true);
    setPage(1);
    setFilters((f) => ({ ...f, status: e.target.value }));
  };

  const changePage = (p) => {
    setLoading(true);
    setPage(p);
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await client.delete(`/company/jobs/${toDelete.id}`);
      setNotice('Job vacancy deleted.');
      setError('');
      load();
    } catch (err) {
      setNotice('');
      setError(parseApiError(err).message);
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
      <Alert>{error}</Alert>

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