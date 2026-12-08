import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function WorkerOnlyRoute({ children }) {
  const { user } = useAuth();
  return user?.is_worker ? children : <Navigate to="/student" replace />;
}
