import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Card, PageHeader } from '../../components/ui';
import AdminDashboardView from '../../components/dashboard/AdminDashboardView';
import CompanyDashboardView from '../../components/dashboard/CompanyDashboardView';
import StudentDashboardView from '../../components/dashboard/StudentDashboardView';

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await client.get('/dashboard');
      setData(response.data.data);
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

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
            : 'TVET Career & Learning Dashboard'
        }
      />

      <Alert>{error}</Alert>

      {loading && !data ? (
        <Card>Loading dashboard analytics...</Card>
      ) : data ? (
        <>
          {role === 'superadmin' && <AdminDashboardView data={data} />}
          {role === 'company' && <CompanyDashboardView data={data} />}
          {role === 'student' && <StudentDashboardView data={data} />}
        </>
      ) : null}
    </>
  );
}
