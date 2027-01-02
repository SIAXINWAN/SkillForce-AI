import { useEffect, useMemo, useRef, useState } from 'react';
import client from '../../api/client';
import UserDetailModal from '../../components/admin/UserDetailModal';
import usePagedList from '../../hooks/usePagedList';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import { USER_ROLES, USER_STATUSES } from '../../utils/options';
import { collectSuggestions } from '../../utils/suggestions';
import {
  Alert, Badge, Button, Card, Input, Modal, PageHeader, Pagination, Select, Table,
} from '../../components/ui';

const ROLE_FILTER = [{ value: '', label: 'All roles' }, ...USER_ROLES];
const STATUS_FILTER = [{ value: '', label: 'All statuses' }, ...USER_STATUSES];

export default function UserListPage() {
  const list = usePagedList('/admin/users', { search: '', role: '', status: '' });
  const [searchText, setSearchText] = useState('');
  const [knownUsers, setKnownUsers] = useState([]);
  const debouncedSearch = useDebouncedValue(searchText, 120);
  const isFirstRun = useRef(true);

  useEffect(() => {
    if (list.items.length > 0) {
      setKnownUsers((prev) => {
        const map = new Map(prev.map((u) => [u.id, u]));
        list.items.forEach((u) => map.set(u.id, u));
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

  const userSuggestions = useMemo(
    () => collectSuggestions(knownUsers, [(u) => u.name, (u) => u.email, (u) => u.company_name]),
    [knownUsers]
  );
  const [viewId, setViewId] = useState(null);
  const [target, setTarget] = useState(null); // the user whose status is about to change
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');

  const suspending = target?.status === 'active';
  const nextStatus = suspending ? 'suspended' : 'active';

  const applySearch = (e) => {
    e.preventDefault();
    list.updateFilters({ search: searchText });
  };

  const confirmStatusChange = async () => {
    setSaving(true);
    try {
      await client.patch(`/admin/users/${target.id}/status`, { status: nextStatus });
      setNotice(`${target.name} is now ${nextStatus}.`);
      setActionError('');
      list.reload();
    } catch (err) {
      setNotice('');
      setActionError(parseApiError(err).message);
    } finally {
      setTarget(null);
      setSaving(false);
    }
  };

  const details = (u) =>
    (u.role === 'company' ? [u.company_name, u.industry] : [u.programme, u.institution])
      .filter(Boolean)
      .join(' · ') || '-';

  const columns = [
    {
      key: 'name',
      header: 'Name',
      sortType: 'string',
      render: (r) => (
        <>
          <strong>{r.name}</strong>
          <div className="text-muted">{r.email}</div>
        </>
      ),
    },
    { key: 'role', header: 'Role', sortType: 'string', render: (r) => <Badge status={r.role} /> },
    { key: 'details', header: 'Details', render: details },
    {
      key: 'activity',
      header: 'Activity',
      render: (r) => (r.role === 'company' ? `${r.jobs_count} jobs` : `${r.applications_count} applications`),
    },
    { key: 'status', header: 'Status', sortType: 'string', render: (r) => <Badge status={r.status} /> },
    { key: 'created_at', header: 'Registered', sortType: 'date', render: (r) => formatDate(r.created_at) },
    {
      key: 'actions',
      header: 'Actions',
      render: (r) => (
        <div style={{ display: 'flex', gap: 8 }}>
          <Button size="sm" onClick={() => setViewId(r.id)}>View</Button>
          <Button
            size="sm"
            variant={r.status === 'active' ? 'danger' : 'default'}
            onClick={() => setTarget(r)}
          >
            {r.status === 'active' ? 'Suspend' : 'Activate'}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader title="Users" />
      <Alert type="success">{notice}</Alert>
      <Alert>{actionError || list.error}</Alert>

      <Card>
        <form className="filter-bar" onSubmit={applySearch}>
          <Input
            name="search"
            placeholder="Search by name, email or company"
            value={searchText}
            suggestions={userSuggestions}
            onSelectSuggestion={(val) => {
              setSearchText(val);
              list.updateFilters({ search: val });
            }}
            onChange={(e) => setSearchText(e.target.value)}
          />
          <Select
            name="role"
            value={list.filters.role}
            options={ROLE_FILTER}
            onChange={(e) => list.updateFilters({ role: e.target.value })}
          />
          <Select
            name="status"
            value={list.filters.status}
            options={STATUS_FILTER}
            onChange={(e) => list.updateFilters({ status: e.target.value })}
          />
          <Button type="submit">Search</Button>
        </form>

        {list.loading ? (
          <div className="empty-state">Loading...</div>
        ) : (
          <Table columns={columns} rows={list.items} emptyText="No users found" />
        )}
        <Pagination pagination={list.pagination} onPageChange={list.changePage} label="users" />
      </Card>

      {viewId && <UserDetailModal userId={viewId} onClose={() => setViewId(null)} />}

      {target && (
        <Modal
          title={suspending ? 'Suspend account' : 'Activate account'}
          confirmText={suspending ? 'Suspend' : 'Activate'}
          confirmVariant={suspending ? 'danger' : 'primary'}
          busy={saving}
          onClose={() => setTarget(null)}
          onConfirm={confirmStatusChange}
        >
          {suspending ? (
            <>
              <p style={{ marginTop: 0 }}>
                Suspend <strong>{target.name}</strong>? They will be signed out immediately and cannot sign in again
                until the account is activated.
              </p>
              {target.role === 'company' && (
                <p style={{ marginBottom: 0 }}>
                  This company's job vacancies will be hidden from students and students cannot apply to them.
                </p>
              )}
            </>
          ) : (
            <p style={{ margin: 0 }}>
              Activate <strong>{target.name}</strong>? They will be able to sign in again.
            </p>
          )}
        </Modal>
      )}
    </>
  );
}
