import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';

export default function ProtectedRoute({ roles, children }) {
  const { user, loading, logout } = useAuth();
  const location = useLocation();

  const isRoleMismatch = Boolean(user && roles && !roles.includes(user.role));

  useEffect(() => {
    if (isRoleMismatch) {
      logout();
    }
  }, [isRoleMismatch, logout]);

  if (loading) return <div className="center-screen">Loading...</div>;
  if (!user || isRoleMismatch) {
    return <Navigate to="/login" state={{ from: location, roleMismatch: isRoleMismatch }} replace />;
  }

  return children;
}