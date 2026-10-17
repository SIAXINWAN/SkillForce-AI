import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { HOME } from '../../utils/roles';

export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();

  if (loading) return <div className="center-screen">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={HOME[user.role]} replace />;

  return children;
}