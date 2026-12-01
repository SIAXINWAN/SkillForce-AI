import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Button, Card, CreativeLoader, PageHeader } from '../../components/ui';
import AdminDashboardView from '../../components/dashboard/AdminDashboardView';
import CompanyDashboardView from '../../components/dashboard/CompanyDashboardView';
import StudentDashboardView from '../../components/dashboard/StudentDashboardView';

export default function DashboardPage() {
  const { user } = useAuth();
  const cacheKey = `dashboard-data-${user?.id}`;
  const [showCompanyGuide, setShowCompanyGuide] = useState(false);

  const [data, setData] = useState(() => {
    try {
      const cached = sessionStorage.getItem(cacheKey);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(() => !sessionStorage.getItem(cacheKey));
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await client.get('/dashboard');
      sessionStorage.setItem(cacheKey, JSON.stringify(response.data.data));
      setData(response.data.data);
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [cacheKey]);

  useEffect(() => {
    load();
  }, [load]);

  const role = user?.role;

  return (
    <>
      <PageHeader
        title={
          role === 'superadmin'
            ? 'Platform Operations & Analytics'
            : role === 'company'
            ? 'Talent & Operations Dashboard'
            : data?.overview?.is_worker
            ? 'Worker Operations & Workspace'
            : 'TVET Job Board & Career Hub'
        }
        action={
          role === 'company' ? (
            <Button variant="secondary" onClick={() => setShowCompanyGuide(true)}>
              📘 Workflow Handbook
            </Button>
          ) : null
        }
      />

      <Alert>{error}</Alert>

      {loading && !data ? (
        <CreativeLoader message="Loading dashboard analytics..." />
      ) : data ? (
        <>
          {role === 'superadmin' && <AdminDashboardView data={data} />}
          {role === 'company' && (
            <CompanyDashboardView
              data={data}
              showGuide={showCompanyGuide}
              onCloseGuide={() => setShowCompanyGuide(false)}
            />
          )}
          {role === 'student' && <StudentDashboardView data={data} />}
        </>
      ) : null}
    </>
  );
}
