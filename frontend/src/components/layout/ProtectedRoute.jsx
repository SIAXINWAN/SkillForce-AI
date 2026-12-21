import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import CreativeLoader from '../ui/CreativeLoader';

export default function ProtectedRoute({ roles, children }) {
  const { user, loading, restoreSession, logout } = useAuth();
  const [checked, setChecked] = useState(Boolean(user));
  const location = useLocation();

  useEffect(() => {
    let active = true;
    if (!user) {
      restoreSession().then((restoredUser) => {
        if (active) setChecked(Boolean(restoredUser));
      });
    } else {
      setChecked(true);
    }
    return () => { active = false; };
  }, [restoreSession, user]);

  const isRoleMismatch = Boolean(user && roles && !roles.includes(user.role));

  useEffect(() => {
    if (isRoleMismatch) {
      logout();
    }
  }, [isRoleMismatch, logout]);

  if (loading) return <CreativeLoader fullScreen message="Restoring your Talentry session..." />;
  if (!checked && !user) return null;
  if (!user || isRoleMismatch) {
    return <Navigate to="/login" state={{ from: location, roleMismatch: isRoleMismatch }} replace />;
  }

  return children;
}
