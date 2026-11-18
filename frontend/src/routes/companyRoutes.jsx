/* eslint-disable react-refresh/only-export-components */
import { lazy } from 'react';
import { Route } from 'react-router-dom';
import DashboardPage from '../pages/common/DashboardPage';
import JobListPage from '../pages/company/JobListPage';
import JobFormPage from '../pages/company/JobFormPage';
import ApplicantListPage from '../pages/company/ApplicantListPage';
import ApplicantDetailsPage from '../pages/company/ApplicantDetailsPage';
import CandidateJobsPage from '../pages/company/CandidateJobsPage';
import ProfilePage from '../pages/company/ProfilePage';
import ReviewQueuePage from '../pages/company/ReviewQueuePage.jsx';
const TrainerPage = lazy(() => import('../pages/company/TrainerPage'));
import CompanyAiModelListPage from '../pages/company/AiModelListPage';
import CompanyAssessmentModuleListPage from '../pages/company/AssessmentModuleListPage';
import CompanyAssessmentModuleFormPage from '../pages/company/AssessmentModuleFormPage';
import WorkerListPage from '../pages/company/WorkerListPage';
import WorkerDetailPage from '../pages/company/WorkerDetailPage';
import OrderDetailPage from '../pages/company/OrderDetailPage';
import OrderListPage from '../pages/company/OrderListPage';
import OrderFormPage from '../pages/company/OrderFormPage';
import AssignmentDetailPage from '../pages/company/AssignmentDetailPage';
import AssignmentCreatePage from '../pages/company/AssignmentCreatePage';
import AssignmentUpdatePage from '../pages/company/AssignmentUpdatePage';
import CandidateResumePage from '../pages/company/CandidateResumePage';
import CompanyNotificationsPage from '../pages/company/CompanyNotificationsPage';
import PaymentHistoryPage from '../pages/company/PaymentHistoryPage.jsx';
import ReceiptListPage from '../pages/company/ReceiptListPage.jsx';
import ReceiptDetailPage from '../pages/company/ReceiptDetailPage.jsx';
import ReceiptPayPage from '../pages/company/ReceiptPayPage.jsx';
import AchievementListPage from '../pages/company/AchievementListPage.jsx';
import AchievementCreatePage from '../pages/company/AchievementCreatePage.jsx';
import AchievementDetailPage from '../pages/company/AchievementDetailPage.jsx';

export default [
  <Route key="dashboard" index element={<DashboardPage />} />,
  <Route key="jobs" path="jobs" element={<JobListPage />} />,
  <Route key="jobs-new" path="jobs/new" element={<JobFormPage />} />,
  <Route key="jobs-edit" path="jobs/:id/edit" element={<JobFormPage />} />,
  <Route key="applicants" path="jobs/:id/applications" element={<ApplicantListPage />} />,
  <Route key="applicant-details" path="applications/:id" element={<ApplicantDetailsPage />} />,
  <Route key="candidate-resume" path="applications/:id/resume" element={<CandidateResumePage />} />,
  <Route key="company-notifications" path="notifications" element={<CompanyNotificationsPage />} />,
  <Route key="candidates" path="applications" element={<CandidateJobsPage />} />,
  <Route key="profile" path="profile" element={<ProfilePage />} />,
  <Route key="reviews" path="reviews" element={<ReviewQueuePage />} />,
  <Route key="workers" path="workers" element={<WorkerListPage />} />,
  <Route key="worker-detail" path="workers/:id" element={<WorkerDetailPage />} />,
  <Route key="orders" path="orders" element={<OrderListPage />} />,
  <Route key="orders-new" path="orders/new" element={<OrderFormPage />} />,
  <Route key="orders-edit" path="orders/:id/edit" element={<OrderFormPage />} />,
  <Route key="order-detail" path="orders/:id" element={<OrderDetailPage />} />,
  <Route key="orders-assignments-create" path="orders/:id/assignments" element={<AssignmentCreatePage />} />,
  <Route key="assignments-edit" path="assignments/:id/edit" element={<AssignmentUpdatePage />} />,
  <Route key="assignment-detail" path="assignments/:id" element={<AssignmentDetailPage />} />,
  <Route key="company-trainer" path="ai-models/train" element={<TrainerPage />} />,
  <Route key="company-ai-models" path="ai-models" element={<CompanyAiModelListPage />} />,
  <Route key="company-modules" path="assessment-modules" element={<CompanyAssessmentModuleListPage />} />,
  <Route key="company-modules-new" path="assessment-modules/new" element={<CompanyAssessmentModuleFormPage />} />,
  <Route key="company-modules-edit" path="assessment-modules/:id/edit" element={<CompanyAssessmentModuleFormPage />} />,
  <Route key="receipts" path="receipts" element={<ReceiptListPage />} />,
  <Route key="receipts-detail" path="receipts/:id" element={<ReceiptDetailPage />} />,
  <Route key="receipts-pay" path="receipts/pay" element={<ReceiptPayPage />} />,
  <Route key="payment-history" path="receipts/payment-history" element={<PaymentHistoryPage />} />,
  <Route key="achievements" path="badges" element={<AchievementListPage />} />,
  <Route key="achievements-new" path="badges/new" element={<AchievementCreatePage />} />,
  <Route key="achievements-detail" path="badges/:id" element={<AchievementDetailPage />} />,
];
