import { Route } from 'react-router-dom';
import DashboardPage from '../pages/common/DashboardPage';

export default [
  <Route key="dashboard" index element={<DashboardPage />} />,
  // Future teammates will add routes here: <Route key="jobs" path="jobs" element={<JobsPage />} />,
];