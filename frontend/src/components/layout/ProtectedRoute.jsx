import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import CreativeLoader from '../ui/CreativeLoader';

export default function ProtectedRoute({ roles, children }) {
  const { user, loading, sessionChecked, restoreSession, retryRestoreSession, logout } = useAuth();
  const [checked, setChecked] = useState(Boolean(user) || sessionChecked);
  const location = useLocation();

  useEffect(() => {
    let active = true;
    if (!user && !sessionChecked) {
      restoreSession()
        .then((restoredUser) => {
          if (active) setChecked(Boolean(restoredUser));
        })
        .catch(() => {
          // Session status is unknown during network/server errors; don't leave
          // the route stuck on the restore loader or incorrectly log the user out.
          if (active) setChecked(true);
        });
    } else {
      setChecked(true);
    }
    return () => { active = false; };
  }, [restoreSession, user, sessionChecked]);

  const isRoleMismatch = Boolean(user && roles && !roles.includes(user.role));

  useEffect(() => {
    if (isRoleMismatch) {
      logout();
    }
  }, [isRoleMismatch, logout]);

  if (loading) return <CreativeLoader fullScreen message="Restoring your Talentry session..." />;
  if (!checked && !user) return null;
  if (!user || isRoleMismatch) {
    if (!user && checked) {
      return (
        <div style={{ minHeight: '100vh', display: 'grid', placeItems: 'center', padding: 24, background: '#f1f5f9' }}>
          <div style={{ width: 'min(100%, 440px)', padding: 28, borderRadius: 16, background: '#fff', textAlign: 'center', boxShadow: '0 12px 32px rgba(15,23,42,.08)' }}>
            <h2 style={{ marginTop: 0 }}>Could not restore your session</h2>
            <p style={{ color: '#64748b' }}>Check your connection or sign in again.</p>
            <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
              <button className="btn btn-primary" onClick={() => { setChecked(false); retryRestoreSession().then((restoredUser) => setChecked(Boolean(restoredUser))).catch(() => setChecked(true)); }}>Try again</button>
              <button className="btn" onClick={() => { window.location.assign('/login'); }}>Go to login</button>
            </div>
          </div>
        </div>
      );
    }
    return <Navigate to="/login" state={{ from: location, roleMismatch: isRoleMismatch }} replace />;
  }

  return children;
}
