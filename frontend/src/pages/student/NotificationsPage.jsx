import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import client from '../../api/client';
import usePagedList from '../../hooks/usePagedList';
import { useNotifications } from '../../context/NotificationContext';
import { parseApiError } from '../../utils/apiError';
import { formatDateTime } from '../../utils/format';
import { Alert, Button, Card, EmptyState, PageHeader, Pagination, Select } from '../../components/ui';

const FILTER_OPTIONS = [
  { value: '', label: 'All notifications' },
  { value: '1', label: 'Unread only' },
];

export default function NotificationsPage() {
  const navigate = useNavigate();
  const { unread, refresh } = useNotifications();
  const list = usePagedList('/student/notifications', { unread: '' });
  const [error, setError] = useState('');

  // Mark as read, then route to the relevant workspace page based on notification type
  const open = async (n) => {
    if (!n.read) {
      try {
        await client.post(`/student/notifications/${n.id}/read`);
        refresh();
      } catch {
        /* still open */
      }
    }
    const type = n.type || '';
    if (type.startsWith('task_')) {
      navigate('/student/tasks');
      return;
    }
    if (type.startsWith('receipt_')) {
      navigate('/student/receipts');
      return;
    }
    if (type === 'badge_issued') {
      navigate('/student/portfolio');
      return;
    }
    if (n.application_id) {
      navigate(`/student/applications/${n.application_id}`);
    }
  };

  const markAll = async () => {
    try {
      await client.post('/student/notifications/read-all');
      setError('');
      list.reload();
      refresh();
    } catch (err) {
      setError(parseApiError(err).message);
    }
  };

  let content;
  if (list.loading) {
    content = <div className="empty-state">Loading...</div>;
  } else if (list.items.length === 0) {
    content = <EmptyState message="No notifications" />;
  } else {
    content = list.items.map((n) => (
      <div
        key={n.id}
        role="button"
        tabIndex={0}
        className={'notification-item' + (n.read ? '' : ' unread')}
        onClick={() => open(n)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') open(n);
        }}
      >
        <div className="notification-title">{n.title}</div>
        <div>{n.message}</div>
        <div className="notification-meta">
          {n.job_title} at {n.company_name} · {formatDateTime(n.created_at)}
        </div>
      </div>
    ));
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        action={<Button onClick={markAll} disabled={unread === 0}>Mark all as read</Button>}
      />
      <Alert>{error || list.error}</Alert>

      <Card>
        <div style={{ maxWidth: 220, marginBottom: 12 }}>
          <Select
            name="unread"
            value={list.filters.unread}
            options={FILTER_OPTIONS}
            onChange={(e) => list.updateFilters({ unread: e.target.value })}
          />
        </div>
        {content}
        <Pagination pagination={list.pagination} onPageChange={list.changePage} />
      </Card>
    </>
  );
}