import lazyRoute from '../utils/lazyRoute';
import { Route } from 'react-router-dom';
const TrainerPage = lazyRoute(() => import('../pages/trainer/TrainerPage'));
const DashboardPage = lazyRoute(() => import('../pages/common/DashboardPage'));
const AiModelListPage = lazyRoute(() => import('../pages/admin/AiModelListPage'));
const AiModelFormPage = lazyRoute(() => import('../pages/admin/AiModelFormPage'));
const AssessmentModuleListPage = lazyRoute(() => import('../pages/admin/AssessmentModuleListPage'));
const AssessmentModuleFormPage = lazyRoute(() => import('../pages/admin/AssessmentModuleFormPage'));
const UserListPage = lazyRoute(() => import('../pages/admin/UserListPage'));

export function preloadAdminRoute(path) {
  const routes = {
    '/admin': DashboardPage,
    '/admin/users': UserListPage,
    '/admin/ai-models/train': TrainerPage,
    '/admin/ai-models': AiModelListPage,
    '/admin/assessment-modules': AssessmentModuleListPage,
  };
  const route = routes[path];
  return route ? route.preload() : Promise.resolve();
}

export default [
  <Route key="dashboard" index element={<DashboardPage />} />,

  <Route key="ai-models" path="ai-models" element={<AiModelListPage />} />,
  <Route key="ai-models-new" path="ai-models/new" element={<AiModelFormPage />} />,
  <Route key="ai-models-edit" path="ai-models/:id/edit" element={<AiModelFormPage />} />,
  <Route key="ai-models-train" path="ai-models/train" element={<TrainerPage />} />,

  <Route key="modules" path="assessment-modules" element={<AssessmentModuleListPage />} />,
  <Route key="modules-new" path="assessment-modules/new" element={<AssessmentModuleFormPage />} />,
  <Route key="modules-edit" path="assessment-modules/:id/edit" element={<AssessmentModuleFormPage />} />,

  <Route key="users" path="users" element={<UserListPage />} />
];

