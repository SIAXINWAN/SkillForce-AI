/* eslint-disable react-refresh/only-export-components */
import { lazy } from 'react';
import { Route } from 'react-router-dom';
const AssessmentPage = lazy(() => import('../pages/student/AssessmentPage'));
const DashboardPage = lazy(() => import('../pages/common/DashboardPage'));
const JobBoardPage = lazy(() => import('../pages/student/JobBoardPage'));
const JobDetailsPage = lazy(() => import('../pages/student/JobDetailsPage'));
const ApplicationListPage = lazy(() => import('../pages/student/ApplicationListPage'));
const ApplicationDetailsPage = lazy(() => import('../pages/student/ApplicationDetailsPage'));
const ProfilePage = lazy(() => import('../pages/student/ProfilePage'));
const NotificationsPage = lazy(() => import('../pages/student/NotificationsPage'));
const TaskBoardPage = lazy(() => import('../pages/student/TaskBoardPage'));
const TaskDetailPage = lazy(() => import('../pages/student/TaskDetailPage'));
const TaskSubmitPage = lazy(() => import('../pages/student/TaskSubmitPage.jsx'));
const PortfolioPage = lazy(() => import('../pages/student/PortfolioPage.jsx'));
const PortfolioDetailPage = lazy(() => import('../pages/student/PortfolioDetailPage.jsx'));
const BadgeDetailPage = lazy(() => import('../pages/student/BadgeDetailPage.jsx'));
const ApplicationResumePage = lazy(() => import('../pages/student/ApplicationResumePage'));
const SubmitReceiptPage = lazy(() => import('../pages/student/SubmitReceiptPage.jsx'));
const ReceiptListPage = lazy(() => import('../pages/student/ReceiptListPage.jsx'));
const ReceiptDetailPage = lazy(() => import('../pages/student/ReceiptDetailPage.jsx'));

export default [
    <Route key="dashboard" index element={<DashboardPage/>}/>,
    <Route key="jobs" path="jobs" element={<JobBoardPage/>}/>,
    <Route key="job-details" path="jobs/:id" element={<JobDetailsPage/>}/>,
    <Route key="applications" path="applications" element={<ApplicationListPage/>}/>,
    <Route key="application-details" path="applications/:id" element={<ApplicationDetailsPage/>}/>,
    <Route key="assessment" path="applications/:id/assessment" element={<AssessmentPage/>}/>,
    <Route key="app-resume" path="applications/:id/resume" element={<ApplicationResumePage />} />,
    <Route key="profile" path="profile" element={<ProfilePage/>}/>,
    <Route key="notifications" path="notifications" element={<NotificationsPage/>}/>,
    <Route key="tasks" path="tasks" element={<TaskBoardPage/>}/>,
    <Route key="task-detail" path="tasks/:id" element={<TaskDetailPage/>}/>,
    <Route key="task-submit" path="tasks/:id/submit" element={<TaskSubmitPage/>}/>,
    <Route key="portfolio" path="portfolio" element={<PortfolioPage/>}/>,
    <Route key="portfolio-detail" path="portfolio/:id" element={<PortfolioDetailPage />} />,
    <Route key="badges-detail" path="badges/:id" element={<BadgeDetailPage />} />,
    <Route key="receipts-submit" path="tasks/:id/receipts" element={<SubmitReceiptPage />} />,
    <Route key="receipts" path="receipts" element={<ReceiptListPage />} />,
    <Route key="receipts-detail" path="receipts/:id" element={<ReceiptDetailPage />} />,
    // Future teammates will add routes here: <Route key="applications" path="applications" element={<ApplicationsPage />} />,
];