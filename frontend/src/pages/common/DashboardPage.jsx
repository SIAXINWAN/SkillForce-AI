import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Card, PageHeader } from '../../components/ui';

export default function DashboardPage() {
  const { user } = useAuth();
  const cacheKey = `dashboard-stats-${user.id}`;
  const [stats, setStats] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(cacheKey)) || [];
    } catch {
      return [];
    }
  });
  const [loading, setLoading] = useState(() => !sessionStorage.getItem(cacheKey));
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    try {
      const response = await client.get('/dashboard');
      const latestStats = response.data.data.stats;
      sessionStorage.setItem(cacheKey, JSON.stringify(latestStats));
      setStats(latestStats);
      setError('');
    } catch (err) {
      setError(parseApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [cacheKey]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  return (
    <>
      <PageHeader title="Dashboard" />
      <Card>Welcome, {user.name}. Your role is {user.role}.</Card>
      <Alert>{error}</Alert>
      <div className="dashboard-stats">
        {loading && stats.length === 0 ? (
          <Card>Loading...</Card>
        ) : (
          stats.map((stat) => (
            <Card key={stat.key} title={stat.label}>
              <div className="dashboard-stat-value">{stat.value}</div>
            </Card>
          ))
        )}
      </div>
    </>
  );
}