const studentRouteLoaders = {
  '/student': () => import('../pages/common/DashboardPage'),
  '/student/jobs': () => import('../pages/student/JobBoardPage'),
  '/student/applications': () => import('../pages/student/ApplicationListPage'),
  '/student/portfolio': () => import('../pages/student/PortfolioPage.jsx'),
  '/student/tasks': () => import('../pages/student/TaskBoardPage'),
  '/student/receipts': () => import('../pages/student/ReceiptListPage'),
  '/student/profile': () => import('../pages/student/ProfilePage'),
  '/student/notifications': () => import('../pages/student/NotificationsPage'),
  '/student/applications/:id': () => import('../pages/student/ApplicationDetailsPage'),
  '/student/jobs/:id': () => import('../pages/student/JobDetailsPage'),
  '/student/tasks/:id': () => import('../pages/student/TaskDetailPage'),
};

export function preloadStudentRoute(path) {
  return studentRouteLoaders[path]?.() ?? Promise.resolve();
}
