/* eslint-disable react-refresh/only-export-components */
import { lazy } from 'react';
import { Route } from 'react-router-dom';
const TrainerPage = lazy(() => import('../pages/trainer/TrainerPage'));
const DashboardPage = lazy(() => import('../pages/common/DashboardPage'));
const AiModelListPage = lazy(() => import('../pages/admin/AiModelListPage'));
const AiModelFormPage = lazy(() => import('../pages/admin/AiModelFormPage'));
const AssessmentModuleListPage = lazy(() => import('../pages/admin/AssessmentModuleListPage'));
const AssessmentModuleFormPage = lazy(() => import('../pages/admin/AssessmentModuleFormPage'));
const UserListPage = lazy(() => import('../pages/admin/UserListPage'));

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

