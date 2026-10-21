import { Route } from 'react-router-dom';
import DashboardPage from '../pages/common/DashboardPage';
import AssessmentPage from '../pages/student/AssessmentPage';

export default [
  <Route key="dashboard" index element={<DashboardPage />} />,
  <Route key="assessment" path="applications/:id/assessment" element={<AssessmentPage />} />,
  
  // Future teammates will add routes here: <Route key="applications" path="applications" element={<ApplicationsPage />} />,
];