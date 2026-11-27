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

export default function CompanyNotificationsPage() {
  const navigate = useNavigate();
  const { unread, refresh } = useNotifications();
  const list = usePagedList('/company/notifications', { unread: '' });
  const [error, setError] = useState('');

  // Mark as read, then route to the relevant workspace page based on notification type
  const open = async (n) => {
    if (!n.read) {
      try {
        await client.post(`/company/notifications/${n.id}/read`);
        refresh();
      } catch {
        /* proceed to navigate anyway */
      }
    }
    const type = n.type || '';
    if (type.startsWith('task_')) {
      navigate('/company/reviews');
      return;
    }
    if (type.startsWith('receipt_')) {
      navigate('/company/receipts');
      return;
    }
    if (n.application_id) {
      navigate(`/company/applications/${n.application_id}`);
    }
  };

  const markAll = async () => {
    try {
      await client.post('/company/notifications/read-all');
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
    content = <EmptyState message="No company notifications" />;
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
          {n.student_name ? `Candidate: ${n.student_name} · ` : ''}
          {n.job_title ? `Role: ${n.job_title} · ` : ''}
          {formatDateTime(n.created_at)}
        </div>
      </div>
    ));
  }

  return (
    <>
      <PageHeader
        title="Company Notifications"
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
