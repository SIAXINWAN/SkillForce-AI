import { Route } from 'react-router-dom';
import DashboardPage from '../pages/common/DashboardPage';
import JobListPage from '../pages/company/JobListPage';
import JobFormPage from '../pages/company/JobFormPage';
import ProfilePage from '../pages/company/ProfilePage';
import ReviewQueuePage from "../pages/company/ReviewQueuePage.jsx";

export default [
  <Route key="dashboard" index element={<DashboardPage />} />,
  <Route key="jobs" path="jobs" element={<JobListPage />} />,
  <Route key="jobs-new" path="jobs/new" element={<JobFormPage />} />,
  <Route key="jobs-edit" path="jobs/:id/edit" element={<JobFormPage />} />,
  <Route key="profile" path="profile" element={<ProfilePage />} />,
  <Route key="reviews" path="reviews" element={<ReviewQueuePage />} />,
];