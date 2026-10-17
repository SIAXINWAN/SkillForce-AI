import { Route } from 'react-router-dom';
import DashboardPage from '../pages/common/DashboardPage';

export default [
  <Route key="dashboard" index element={<DashboardPage />} />,
  // Here to add：<Route key="users" path="users" element={<UsersPage />} />,
];