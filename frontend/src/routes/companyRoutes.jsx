import lazyRoute from '../utils/lazyRoute';
import { Route } from 'react-router-dom';
const TrainerPage = lazyRoute(() => import('../pages/company/TrainerPage'));
const DashboardPage = lazyRoute(() => import('../pages/common/DashboardPage'));
const JobListPage = lazyRoute(() => import('../pages/company/JobListPage'));
const JobDetailPage = lazyRoute(() => import('../pages/company/JobDetailPage'));
const JobFormPage = lazyRoute(() => import('../pages/company/JobFormPage'));
const ApplicantListPage = lazyRoute(() => import('../pages/company/ApplicantListPage'));
const ApplicantDetailsPage = lazyRoute(() => import('../pages/company/ApplicantDetailsPage'));
const CandidateJobsPage = lazyRoute(() => import('../pages/company/CandidateJobsPage'));
const ProfilePage = lazyRoute(() => import('../pages/company/ProfilePage'));
const DataExportPage = lazyRoute(() => import('../pages/common/DataExportPage'));
const ReviewQueuePage = lazyRoute(() => import('../pages/company/ReviewQueuePage.jsx'));
const CompanyAiModelListPage = lazyRoute(() => import('../pages/company/AiModelListPage'));
const CompanyAssessmentModuleListPage = lazyRoute(() => import('../pages/company/AssessmentModuleListPage'));
const CompanyAssessmentModuleFormPage = lazyRoute(() => import('../pages/company/AssessmentModuleFormPage'));
const WorkerListPage = lazyRoute(() => import('../pages/company/WorkerListPage'));
const WorkerDetailPage = lazyRoute(() => import('../pages/company/WorkerDetailPage'));
const OrderDetailPage = lazyRoute(() => import('../pages/company/OrderDetailPage'));
const OrderListPage = lazyRoute(() => import('../pages/company/OrderListPage'));
const OrderFormPage = lazyRoute(() => import('../pages/company/OrderFormPage'));
const AssignmentDetailPage = lazyRoute(() => import('../pages/company/AssignmentDetailPage'));
const AssignmentCreatePage = lazyRoute(() => import('../pages/company/AssignmentCreatePage'));
const AssignmentUpdatePage = lazyRoute(() => import('../pages/company/AssignmentUpdatePage'));
const CandidateResumePage = lazyRoute(() => import('../pages/company/CandidateResumePage'));
const CompanyNotificationsPage = lazyRoute(() => import('../pages/company/CompanyNotificationsPage'));
const PaymentHistoryPage = lazyRoute(() => import('../pages/company/PaymentHistoryPage.jsx'));
const ReceiptListPage = lazyRoute(() => import('../pages/company/ReceiptListPage.jsx'));
const ReceiptDetailPage = lazyRoute(() => import('../pages/company/ReceiptDetailPage.jsx'));
const ReceiptPayPage = lazyRoute(() => import('../pages/company/ReceiptPayPage.jsx'));
const AchievementListPage = lazyRoute(() => import('../pages/company/AchievementListPage.jsx'));
const AchievementCreatePage = lazyRoute(() => import('../pages/company/AchievementCreatePage.jsx'));
const AchievementDetailPage = lazyRoute(() => import('../pages/company/AchievementDetailPage.jsx'));

export function preloadCompanyRoute(path) {
  if (path === '/company/applications/:id') return ApplicantDetailsPage.preload();
  if (path === '/company/jobs') {
    return Promise.all([JobListPage.preload(), JobDetailPage.preload()]);
  }
  const routes = {
    '/company': DashboardPage,
    '/company/export': DataExportPage,
    '/company/applications': CandidateJobsPage,
    '/company/ai-models/train': TrainerPage,
    '/company/ai-models': CompanyAiModelListPage,
    '/company/assessment-modules': CompanyAssessmentModuleListPage,
    '/company/workers': WorkerListPage,
    '/company/orders': OrderListPage,
    '/company/reviews': ReviewQueuePage,
    '/company/receipts': ReceiptListPage,
    '/company/receipts/payment-history': PaymentHistoryPage,
    '/company/badges': AchievementListPage,
    '/company/profile': ProfilePage,
  };
  const route = routes[path];
  return route ? route.preload() : Promise.resolve();
}

export default [
  <Route key="dashboard" index element={<DashboardPage />} />,
  <Route key="jobs" path="jobs" element={<JobListPage />} />,
  <Route key="jobs-new" path="jobs/new" element={<JobFormPage />} />,
  <Route key="jobs-detail" path="jobs/:id" element={<JobDetailPage />} />,
  <Route key="jobs-edit" path="jobs/:id/edit" element={<JobFormPage />} />,
  <Route key="applicants" path="jobs/:id/applications" element={<ApplicantListPage />} />,
  <Route key="applicant-details" path="applications/:id" element={<ApplicantDetailsPage />} />,
  <Route key="candidate-resume" path="applications/:id/resume" element={<CandidateResumePage />} />,
  <Route key="company-notifications" path="notifications" element={<CompanyNotificationsPage />} />,
  <Route key="candidates" path="applications" element={<CandidateJobsPage />} />,
  <Route key="profile" path="profile" element={<ProfilePage />} />,
  <Route key="export" path="export" element={<DataExportPage scope="company" />} />,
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
  <Route key="certificates-detail" path="certificates/:id" element={<AchievementDetailPage />} />,
];
