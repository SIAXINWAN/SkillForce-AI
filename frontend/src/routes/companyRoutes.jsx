import {Route} from 'react-router-dom';
import DashboardPage from '../pages/common/DashboardPage';
import JobListPage from '../pages/company/JobListPage';
import JobFormPage from '../pages/company/JobFormPage';
import ProfilePage from '../pages/company/ProfilePage';
import ReviewQueuePage from "../pages/company/ReviewQueuePage.jsx";
import WorkerListPage from '../pages/company/WorkerListPage';
import WorkerDetailPage from '../pages/company/WorkerDetailPage';
import OrderDetailPage from '../pages/company/OrderDetailPage';
import OrderListPage from '../pages/company/OrderListPage';
import AssignmentDetailPage from '../pages/company/AssignmentDetailPage';

export default [
    <Route key="dashboard" index element={<DashboardPage/>}/>,
    <Route key="jobs" path="jobs" element={<JobListPage/>}/>,
    <Route key="jobs-new" path="jobs/new" element={<JobFormPage/>}/>,
    <Route key="jobs-edit" path="jobs/:id/edit" element={<JobFormPage/>}/>,
    <Route key="profile" path="profile" element={<ProfilePage/>}/>,
    <Route key="reviews" path="reviews" element={<ReviewQueuePage/>}/>,
    <Route key="workers" path="workers" element={<WorkerListPage/>}/>,
    <Route key="worker-detail" path="workers/:id" element={<WorkerDetailPage/>}/>,
    <Route key="orders" path="orders" element={<OrderListPage/>}/>,
    <Route key="order-detail" path="orders/:id" element={<OrderDetailPage/>}/>,
    <Route key="assignment-detail" path="assignments/:id" element={<AssignmentDetailPage/>}/>
];