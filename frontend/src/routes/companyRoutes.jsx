import { Route } from 'react-router-dom';
import DashboardPage from '../pages/common/DashboardPage';
import JobListPage from '../pages/company/JobListPage';
import JobFormPage from '../pages/company/JobFormPage';
import ApplicantListPage from '../pages/company/ApplicantListPage';
import ApplicantDetailsPage from '../pages/company/ApplicantDetailsPage';
import CandidateJobsPage from '../pages/company/CandidateJobsPage';
import ProfilePage from '../pages/company/ProfilePage';
import ReviewQueuePage from "../pages/company/ReviewQueuePage.jsx";
import TrainerPage from '../pages/company/TrainerPage';
import CompanyAiModelListPage from '../pages/company/AiModelListPage';

export default [
  <Route key="dashboard" index element={<DashboardPage />} />,
  <Route key="jobs" path="jobs" element={<JobListPage />} />,
  <Route key="jobs-new" path="jobs/new" element={<JobFormPage />} />,
  <Route key="jobs-edit" path="jobs/:id/edit" element={<JobFormPage />} />,
  <Route key="applicants" path="jobs/:id/applications" element={<ApplicantListPage />} />,
  <Route key="applicant-details" path="applications/:id" element={<ApplicantDetailsPage />} />,
  <Route key="candidates" path="applications" element={<CandidateJobsPage />} />,
  <Route key="profile" path="profile" element={<ProfilePage />} />,
  <Route key="reviews" path="reviews" element={<ReviewQueuePage />} />,
  <Route key="company-trainer" path="ai-models/train" element={<TrainerPage />} />,
  <Route key="company-ai-models" path="ai-models" element={<CompanyAiModelListPage />} />,
];