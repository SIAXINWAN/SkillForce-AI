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
import OrderFormPage from '../pages/company/OrderFormPage';
import AssignmentDetailPage from '../pages/company/AssignmentDetailPage';
import AssignmentCreatePage from '../pages/company/AssignmentCreatePage';
import AssignmentUpdatePage from '../pages/company/AssignmentUpdatePage';
import PaymentHistoryPage from '../pages/company/PaymentHistoryPage.jsx';
import ReceiptListPage from '../pages/company/ReceiptListPage.jsx';
import ReceiptDetailPage from '../pages/company/ReceiptDetailPage.jsx';
import ReceiptPayPage from '../pages/company/ReceiptPayPage.jsx';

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
    <Route key="orders-new" path="orders/new" element={<OrderFormPage/>}/>,
    <Route key="orders-edit" path="orders/:id/edit" element={<OrderFormPage/>}/>,
    <Route key="order-detail" path="orders/:id" element={<OrderDetailPage/>}/>,
    <Route key="orders-assignments-create" path="orders/:id/assignments" element={<AssignmentCreatePage/>}/>,
    <Route key="assignments-edit" path="assignments/:id/edit" element={<AssignmentUpdatePage/>}/>,
    <Route key="assignment-detail" path="assignments/:id" element={<AssignmentDetailPage/>}/>,
    <Route key="receipts" path="receipts" element={<ReceiptListPage/>} />,
    <Route key="receipts-detail" path="receipts/:id" element={<ReceiptDetailPage/>} />,
    <Route key="receipts-pay" path="receipts/pay" element={<ReceiptPayPage/>} />,
    <Route key="payment-history" path="receipts/payment-history" element={<PaymentHistoryPage/>} />
];