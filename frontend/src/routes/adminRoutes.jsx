/* eslint-disable react-refresh/only-export-components */
import { lazy } from 'react';
import { Route } from 'react-router-dom';
import DashboardPage from '../pages/common/DashboardPage';
import AiModelListPage from '../pages/admin/AiModelListPage';
import AiModelFormPage from '../pages/admin/AiModelFormPage';
import AssessmentModuleListPage from '../pages/admin/AssessmentModuleListPage';
import AssessmentModuleFormPage from '../pages/admin/AssessmentModuleFormPage';
import UserListPage from '../pages/admin/UserListPage';
const TrainerPage = lazy(() => import('../pages/trainer/TrainerPage'));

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

