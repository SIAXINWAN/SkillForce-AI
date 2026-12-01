import { lazy, Suspense } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { HOME } from './utils/roles';
import AppLayout from './components/layout/AppLayout';
import ProtectedRoute from './components/layout/ProtectedRoute';
import ErrorBoundary from './components/common/ErrorBoundary';
import CreativeLoader from './components/ui/CreativeLoader';
import DelayedRouteFallback from './components/layout/DelayedRouteFallback';
import ComingSoon from './pages/common/ComingSoon';
import adminRoutes from './routes/adminRoutes';
import companyRoutes from './routes/companyRoutes';
import studentRoutes from './routes/studentRoutes';
import publicRoutes from './routes/publicRoutes';

const LandingPage = lazy(() => import('./pages/public/LandingPage'));
const LoginPage = lazy(() => import('./pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/auth/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/auth/ResetPasswordPage'));

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return <CreativeLoader fullScreen message="Loading Talentry..." />;
  return user ? <Navigate to={HOME[user.role]} replace /> : <LandingPage />;
}

const guarded = (role) => (
  <ProtectedRoute roles={[role]}>
    <AppLayout />
  </ProtectedRoute>
);

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<DelayedRouteFallback />}>
            <Routes>
              <Route path="/" element={<RootRedirect />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />

              {publicRoutes}

              <Route path="/admin" element={guarded('superadmin')}>
                {adminRoutes}
                <Route path="*" element={<ComingSoon />} />
              </Route>

              <Route path="/company" element={guarded('company')}>
                {companyRoutes}
                <Route path="*" element={<ComingSoon />} />
              </Route>

              <Route path="/student" element={guarded('student')}>
                {studentRoutes}
                <Route path="*" element={<ComingSoon />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
