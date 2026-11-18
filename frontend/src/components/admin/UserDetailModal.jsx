import { useEffect, useState } from 'react';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import { Alert, Badge, Button } from '../ui';

function Row({ label, value }) {
  return (
    <div className="detail-row">
      <span className="text-muted">{label}</span>
      <span>{value || '-'}</span>
    </div>
  );
}

export default function UserDetailModal({ userId, onClose }) {
  const [user, setUser] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    client
      .get(`/admin/users/${userId}`)
      .then((res) => {
        if (!cancelled) setUser(res.data.data);
      })
      .catch((err) => {
        if (!cancelled) setError(parseApiError(err).message);
      });

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const p = user?.profile;

  return (
    <div className="modal-overlay">
      <div className="modal modal-wide">
        <h2>{user ? user.name : 'User'}</h2>
        <div className="modal-body">
          <Alert>{error}</Alert>
          {!user && !error && <div className="empty-state">Loading...</div>}

          {user && (
            <>
              <Row label="Email" value={user.email} />
              <Row label="Role" value={<Badge status={user.role} />} />
              <Row label="Status" value={<Badge status={user.status} />} />
              <Row label="Registered" value={formatDate(user.created_at)} />

              {user.role === 'company' ? (
                <>
                  <Row label="Company name" value={p.company_name} />
                  <Row label="Industry" value={p.industry} />
                  <Row label="Address" value={p.address} />
                  <Row label="Phone" value={p.phone} />
                  <Row label="Website" value={p.website} />
                  <Row label="Description" value={p.description} />
                  <Row label="Job vacancies" value={String(user.jobs_count)} />
                </>
              ) : (
                <>
                  <Row label="Phone" value={p.phone} />
                  <Row label="Institution" value={p.institution} />
                  <Row label="Programme" value={p.programme} />
                  <Row label="Graduation year" value={p.graduation_year ? String(p.graduation_year) : ''} />
                  <Row label="Skills" value={p.skills.join(', ')} />
                  <Row label="Bio" value={p.bio} />
                  <Row label="Applications" value={String(user.applications_count)} />
                </>
              )}
            </>
          )}
        </div>
        <div className="modal-actions">
          <Button onClick={onClose}>Close</Button>
        </div>
      </div>
    </div>
  );
}

