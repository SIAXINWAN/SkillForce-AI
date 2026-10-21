import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import usePagedList from '../../hooks/usePagedList';
import { parseApiError } from '../../utils/apiError';
import { ACTIVE_STATUSES } from '../../utils/options';
import {
  Alert, Badge, Button, Card, Input, Modal, PageHeader, Pagination, Select, Table,
} from '../../components/ui';

const STATUS_FILTER = [{ value: '', label: 'All statuses' }, ...ACTIVE_STATUSES];

export default function AiModelListPage() {
  const navigate = useNavigate();
  const list = usePagedList('/admin/ai-models', { search: '', status: '' });
  const [searchText, setSearchText] = useState('');
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const applySearch = (e) => {
    e.preventDefault();
    list.updateFilters({ search: searchText });
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await client.delete(`/admin/ai-models/${toDelete.id}`);
      setNotice('AI model deleted.');
      setActionError('');
      list.reload();
    } catch (err) {
      setNotice('');
      setActionError(parseApiError(err).message);
    } finally {
      setToDelete(null);
      setDeleting(false);
    }
  };

  const columns = [
    { key: 'name', header: 'Name' },
    { key: 'target_label', header: 'Target Label' },
    { key: 'status', header: 'Status', render: (r) => <Badge status={r.status} /> },
    {
      key: 'files_uploaded',
      header: 'Model Files',
      render: (r) => <Badge status={r.files_uploaded ? 'uploaded' : 'missing'} />,
    },
    { key: 'assessment_modules_count', header: 'Modules' },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="sm" onClick={() => navigate(`/admin/ai-models/${r.id}/edit`)}>Edit</Button>
          <Button size="sm" variant="danger" onClick={() => setToDelete(r)}>Delete</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="AI Models"
        action={<Button variant="primary" onClick={() => navigate('/admin/ai-models/new')}>+ New AI Model</Button>}
      />
      <Alert type="success">{notice}</Alert>
      <Alert>{actionError || list.error}</Alert>

      <Card>
        <form className="filter-bar" onSubmit={applySearch}>
          <Input name="search" placeholder="Search by name" value={searchText}
            onChange={(e) => setSearchText(e.target.value)} />
          <Select name="status" value={list.filters.status} options={STATUS_FILTER}
            onChange={(e) => list.updateFilters({ status: e.target.value })} />
          <Button type="submit">Search</Button>
        </form>

        {list.loading ? (
          <div className="empty-state">Loading...</div>
        ) : (
          <Table columns={columns} rows={list.items} emptyText="No AI models found" />
        )}
        <Pagination pagination={list.pagination} onPageChange={list.changePage} />
      </Card>

      {toDelete && (
        <Modal
          title="Delete AI model"
          confirmText="Delete"
          confirmVariant="danger"
          busy={deleting}
          onClose={() => setToDelete(null)}
          onConfirm={confirmDelete}
        >
          Are you sure you want to delete "{toDelete.name}" and its model files? This cannot be undone.
        </Modal>
      )}
    </>
  );
}