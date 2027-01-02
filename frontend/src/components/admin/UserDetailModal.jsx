import { useEffect, useState } from 'react';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { formatDate } from '../../utils/format';
import { Alert, Badge, Modal } from '../ui';

const getInitials = (name) => {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

function Field({ label, value, fullWidth = false }) {
  return (
    <div style={fullWidth ? { gridColumn: '1 / -1' } : undefined}>
      <div style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: 4 }}>
        {label}
      </div>
      <div style={{ fontSize: 13.5, color: '#0f172a', fontWeight: 500, wordBreak: 'break-word' }}>
        {value || '-'}
      </div>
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

  const p = user?.profile || {};
  const skills = Array.isArray(p.skills) ? p.skills : [];

  return (
    <Modal title={user ? 'User Details' : 'User'} size="lg" onClose={onClose}>
      <Alert>{error}</Alert>
      {!user && !error && <div className="empty-state">Loading...</div>}

      {user && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Profile Header */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              padding: '14px 16px',
              borderRadius: 10,
              background: '#f8fafc',
              border: '1px solid #e2e8f0',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
              <span
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: '50%',
                  background: user.role === 'company' ? '#10b981' : '#3b82f6',
                  color: '#ffffff',
                  fontSize: 15,
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                {getInitials(user.name)}
              </span>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: 16, fontWeight: 700, color: '#0f172a' }}>{user.name}</div>
                <div style={{ fontSize: 13, color: '#64748b', wordBreak: 'break-all' }}>{user.email}</div>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <Badge status={user.role} />
              <Badge status={user.status} />
            </div>
          </div>

          {/* 2-Column Metadata Grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
              gap: '14px 20px',
              padding: '4px 2px',
            }}
          >
            <Field label="Registered" value={formatDate(user.created_at)} />
            <Field label="Phone" value={p.phone} />

            {user.role === 'company' ? (
              <>
                <Field label="Company Name" value={p.company_name} />
                <Field label="Industry" value={p.industry} />
                <Field label="Website" value={p.website} />
                <Field label="Job Vacancies" value={String(user.jobs_count ?? 0)} />
                <Field label="Address" value={p.address} fullWidth />
                {p.description && (
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: 6 }}>
                      Description
                    </div>
                    <div style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.55, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 12px', whiteSpace: 'pre-wrap' }}>
                      {p.description}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <>
                <Field label="Institution" value={p.institution} />
                <Field label="Programme" value={p.programme} />
                <Field label="Graduation Year" value={p.graduation_year ? String(p.graduation_year) : '-'} />
                <Field label="Applications" value={String(user.applications_count ?? 0)} />
                <div style={{ gridColumn: '1 / -1' }}>
                  <div style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: 6 }}>
                    Skills
                  </div>
                  {skills.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {skills.map((skill, idx) => (
                        <span
                          key={`${skill}-${idx}`}
                          style={{
                            fontSize: 12,
                            fontWeight: 500,
                            padding: '3px 9px',
                            borderRadius: 6,
                            background: '#f1f5f9',
                            color: '#334155',
                            border: '1px solid #e2e8f0',
                          }}
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <span style={{ fontSize: 13.5, color: '#94a3b8' }}>-</span>
                  )}
                </div>
                {p.bio && (
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div style={{ fontSize: 11.5, fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.03em', marginBottom: 6 }}>
                      Bio
                    </div>
                    <div style={{ fontSize: 13.5, color: '#334155', lineHeight: 1.55, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8, padding: '10px 12px', whiteSpace: 'pre-wrap' }}>
                      {p.bio}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
