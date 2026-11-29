import lazyRoute from '../utils/lazyRoute';
import { Route } from 'react-router-dom';
const AssessmentPage = lazyRoute(() => import('../pages/student/AssessmentPage'));
const DashboardPage = lazyRoute(() => import('../pages/common/DashboardPage'));
const JobBoardPage = lazyRoute(() => import('../pages/student/JobBoardPage'));
const JobDetailsPage = lazyRoute(() => import('../pages/student/JobDetailsPage'));
const ApplicationListPage = lazyRoute(() => import('../pages/student/ApplicationListPage'));
const ApplicationDetailsPage = lazyRoute(() => import('../pages/student/ApplicationDetailsPage'));
const ProfilePage = lazyRoute(() => import('../pages/student/ProfilePage'));
const NotificationsPage = lazyRoute(() => import('../pages/student/NotificationsPage'));
const TaskBoardPage = lazyRoute(() => import('../pages/student/TaskBoardPage'));
const TaskDetailPage = lazyRoute(() => import('../pages/student/TaskDetailPage'));
const TaskSubmitPage = lazyRoute(() => import('../pages/student/TaskSubmitPage.jsx'));
const PortfolioPage = lazyRoute(() => import('../pages/student/PortfolioPage.jsx'));
const PortfolioDetailPage = lazyRoute(() => import('../pages/student/PortfolioDetailPage.jsx'));
const BadgeDetailPage = lazyRoute(() => import('../pages/student/BadgeDetailPage.jsx'));
const ApplicationResumePage = lazyRoute(() => import('../pages/student/ApplicationResumePage'));
const SubmitReceiptPage = lazyRoute(() => import('../pages/student/SubmitReceiptPage.jsx'));
const ReceiptListPage = lazyRoute(() => import('../pages/student/ReceiptListPage.jsx'));
const ReceiptDetailPage = lazyRoute(() => import('../pages/student/ReceiptDetailPage.jsx'));

export function preloadStudentRoute(path) {
    if (path === '/student/applications/:id') return ApplicationDetailsPage.preload();
    if (path === '/student/jobs/:id') return JobDetailsPage.preload();
    if (path === '/student/tasks/:id') return TaskDetailPage.preload();
    const routes = {
        '/student': DashboardPage,
        '/student/jobs': JobBoardPage,
        '/student/applications': ApplicationListPage,
        '/student/portfolio': PortfolioPage,
        '/student/tasks': TaskBoardPage,
        '/student/receipts': ReceiptListPage,
        '/student/profile': ProfilePage,
        '/student/notifications': NotificationsPage,
    };
    const route = routes[path];
    return route ? route.preload() : Promise.resolve();
}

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