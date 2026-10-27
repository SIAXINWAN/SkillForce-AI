import { Route } from 'react-router-dom';
import DashboardPage from '../pages/common/DashboardPage';
import AssessmentPage from '../pages/student/AssessmentPage';
import JobBoardPage from '../pages/student/JobBoardPage';
import JobDetailsPage from '../pages/student/JobDetailsPage';
import ApplicationListPage from '../pages/student/ApplicationListPage';
import ApplicationDetailsPage from '../pages/student/ApplicationDetailsPage';
import ComingSoon from '../pages/common/ComingSoon';

export default [
  <Route key="dashboard" index element={<DashboardPage />} />,
  <Route key="jobs" path="jobs" element={<JobBoardPage />} />,
  <Route key="job-details" path="jobs/:id" element={<JobDetailsPage />} />,
  <Route key="applications" path="applications" element={<ApplicationListPage />} />,
  <Route key="application-details" path="applications/:id" element={<ApplicationDetailsPage />} />,
  <Route key="assessment" path="applications/:id/assessment" element={<AssessmentPage />} />,
  <Route key="portfolio" path="portfolio" element={<ComingSoon />} />,
  
  // Future teammates will add routes here: <Route key="applications" path="applications" element={<ApplicationsPage />} />,
];