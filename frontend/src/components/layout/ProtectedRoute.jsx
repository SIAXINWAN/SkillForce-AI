import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import CreativeLoader from '../ui/CreativeLoader';

export default function ProtectedRoute({ roles, children }) {
  const { user, loading, logout } = useAuth();
  const location = useLocation();

  const isRoleMismatch = Boolean(user && roles && !roles.includes(user.role));

  useEffect(() => {
    if (isRoleMismatch) {
      logout();
    }
  }, [isRoleMismatch, logout]);

  if (loading) return <CreativeLoader fullScreen message="Restoring your Talentry session..." />;
  if (!user || isRoleMismatch) {
    return <Navigate to="/login" state={{ from: location, roleMismatch: isRoleMismatch }} replace />;
  }

  return children;
}