import {Route} from 'react-router-dom';
import DashboardPage from '../pages/common/DashboardPage';
import AssessmentPage from '../pages/student/AssessmentPage';
import ProfilePage from '../pages/student/ProfilePage';
import NotificationsPage from '../pages/student/NotificationsPage';
import TaskBoardPage from '../pages/student/TaskBoardPage';
import TaskDetailPage from '../pages/student/TaskDetailPage';
import TaskSubmitPage from '../pages/student/TaskSubmitPage.jsx'
import PortfolioPage from "../pages/student/PortfolioPage.jsx";
import PortfolioDetailPage from "../pages/student/PortfolioDetailPage.jsx";
import BadgeDetailPage from "../pages/student/BadgeDetailPage.jsx";
import SubmitReceiptPage from "../pages/student/SubmitReceiptPage.jsx";
import ReceiptListPage from "../pages/student/ReceiptListPage.jsx";
import ReceiptDetailPage from "../pages/student/ReceiptDetailPage.jsx";

export default [
    <Route key="dashboard" index element={<DashboardPage/>}/>,
    <Route key="assessment" path="applications/:id/assessment" element={<AssessmentPage/>}/>,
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