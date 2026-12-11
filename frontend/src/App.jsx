import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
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
import client from './api/client';
import './maintenance.css';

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

function PlatformRoutes({ maintenance }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'superadmin';
  if (maintenance?.enabled && user && !isAdmin && ['student', 'company'].includes(user.role)) {
    return <MaintenanceScreen maintenance={maintenance} onCheckAgain={() => client.get('/maintenance-status').then(({ data }) => window.dispatchEvent(new CustomEvent('talentry:maintenance', { detail: data.data }))).catch(() => {})} onLogout={async () => { await logout(); navigate('/login', { replace: true }); }} />;
  }

  return <Routes>
    <Route path="/" element={<RootRedirect />} />
    <Route path="/login" element={<LoginPage />} />
    <Route path="/register" element={<RegisterPage />} />
    <Route path="/forgot-password" element={<ForgotPasswordPage />} />
    <Route path="/reset-password" element={<ResetPasswordPage />} />
    {publicRoutes}
    <Route path="/admin" element={guarded('superadmin')}>{adminRoutes}<Route path="*" element={<ComingSoon />} /></Route>
    <Route path="/company" element={guarded('company')}>{companyRoutes}<Route path="*" element={<ComingSoon />} /></Route>
    <Route path="/student" element={guarded('student')}>{studentRoutes}<Route path="*" element={<ComingSoon />} /></Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

function MaintenanceScreen({ maintenance, onCheckAgain }) {
  const [checking, setChecking] = useState(false);
  const checkAgain = async () => {
    setChecking(true);
    try { await onCheckAgain(); } finally { setChecking(false); }
  };
  return <main className="maintenance-screen">
    <section className="maintenance-card" aria-labelledby="maintenance-title">
      <img className="maintenance-logo" src="/talentry-logo-cropped.png" alt="Talentry" />
      <div className="maintenance-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" /></svg></div>
      <p className="maintenance-eyebrow">We’ll be back shortly</p>
      <h1 id="maintenance-title">System Under Maintenance</h1>
      <p className="maintenance-copy">{maintenance.notice || maintenance.message || 'Talentry is temporarily under maintenance. Please try again later.'}</p>
      <button className="maintenance-check" onClick={checkAgain} disabled={checking}>{checking ? 'Checking…' : 'Check Again'}</button>
    </section>
  </main>;
}

const guarded = (role) => (
  <ProtectedRoute roles={[role]}>
    <AppLayout />
  </ProtectedRoute>
);

export default function App() {
  const [maintenance, setMaintenance] = useState(null);

  useEffect(() => {
    client.get('/maintenance-status').then(({ data }) => setMaintenance(data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const handleMaintenance = (event) => {
      const data = event.detail || {};
      setMaintenance({ enabled: data.enabled ?? data.maintenance ?? true, notice: data.notice || data.message });
    };
    window.addEventListener('talentry:maintenance', handleMaintenance);
    return () => window.removeEventListener('talentry:maintenance', handleMaintenance);
  }, []);

  useEffect(() => {
    const refresh = () => client.get('/maintenance-status').then(({ data }) => setMaintenance(data.data)).catch(() => {});
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<DelayedRouteFallback />}>
            <PlatformRoutes maintenance={maintenance} />
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
