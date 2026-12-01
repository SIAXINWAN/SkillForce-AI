import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import usePagedList from '../../hooks/usePagedList';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { parseApiError } from '../../utils/apiError';
import { ACTIVE_STATUSES } from '../../utils/options';
import { collectSuggestions } from '../../utils/suggestions';
import {
  Alert, Badge, Button, Card, Input, Modal, PageHeader, Pagination, Select, Table,
} from '../../components/ui';

const STATUS_FILTER = [{ value: '', label: 'All statuses' }, ...ACTIVE_STATUSES];

export default function AssessmentModuleListPage() {
  const navigate = useNavigate();
  const list = usePagedList('/admin/assessment-modules', { search: '', status: '' });
  const [searchText, setSearchText] = useState('');
  const [knownItems, setKnownItems] = useState([]);
  const debouncedSearch = useDebouncedValue(searchText, 120);
  const isFirstRun = useRef(true);

  useEffect(() => {
    if (list.items.length > 0) {
      setKnownItems((prev) => {
        const map = new Map(prev.map((m) => [m.id, m]));
        list.items.forEach((m) => map.set(m.id, m));
        return Array.from(map.values());
      });
    }
  }, [list.items]);

  useEffect(() => {
    if (isFirstRun.current) {
      isFirstRun.current = false;
      return;
    }
    list.updateFilters({ search: debouncedSearch });
  }, [debouncedSearch]);

  const moduleSuggestions = useMemo(
    () => collectSuggestions(knownItems, [(m) => m.name, (m) => m.ai_model?.name]),
    [knownItems]
  );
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
      await client.delete(`/admin/assessment-modules/${toDelete.id}`);
      setNotice('Assessment module deleted.');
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
    { key: 'name', header: 'Module', sortType: 'string' },
    { key: 'ai_model', header: 'AI Model', sortType: 'string', sortValue: (r) => r.ai_model?.name, render: (r) => r.ai_model?.name ?? '-' },
    { key: 'duration_seconds', header: 'Duration', sortType: 'number', render: (r) => `${r.duration_seconds}s` },
    { key: 'pass_threshold', header: 'Pass Score', sortType: 'number', render: (r) => `${r.pass_threshold}%` },
    { key: 'status', header: 'Status', sortType: 'string', render: (r) => <Badge status={r.status} /> },
    { key: 'jobs_count', header: 'Used by Jobs', sortType: 'number' },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="sm" onClick={() => navigate(`/admin/assessment-modules/${r.id}/edit`)}>Edit</Button>
          <Button size="sm" variant="danger" onClick={() => setToDelete(r)}>Delete</Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Assessment Modules"
        action={
          <Button variant="primary" onClick={() => navigate('/admin/assessment-modules/new')}>
            + New Module
          </Button>
        }
      />
      <Alert type="success">{notice}</Alert>
      <Alert>{actionError || list.error}</Alert>

      <Card>
        <form className="filter-bar" onSubmit={applySearch}>
          <Input name="search" placeholder="Search by name" value={searchText}
            suggestions={moduleSuggestions}
            onSelectSuggestion={(val) => {
              setSearchText(val);
              list.updateFilters({ search: val });
            }}
            onChange={(e) => setSearchText(e.target.value)} />
          <Select name="status" value={list.filters.status} options={STATUS_FILTER}
            onChange={(e) => list.updateFilters({ status: e.target.value })} />
          <Button type="submit">Search</Button>
        </form>

        {list.loading ? (
          <div className="empty-state">Loading...</div>
        ) : (
          <Table columns={columns} rows={list.items} emptyText="No assessment modules found" />
        )}
        <Pagination pagination={list.pagination} onPageChange={list.changePage} label="assessment modules" />
      </Card>

      {toDelete && (
        <Modal
          title="Delete assessment module"
          confirmText="Delete"
          confirmVariant="danger"
          busy={deleting}
          onClose={() => setToDelete(null)}
          onConfirm={confirmDelete}
        >
          Are you sure you want to delete "{toDelete.name}"? This cannot be undone.
        </Modal>
      )}
    </>
  );
}
