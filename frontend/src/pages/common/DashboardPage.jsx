import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import client from '../../api/client';
import { parseApiError } from '../../utils/apiError';
import { Alert, Button, Card, PageHeader } from '../../components/ui';

export default function DashboardPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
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
    load();
  }, [load]);

  const isCompany = user.role === 'company';

  return (
    <>
      <PageHeader title="Dashboard" />

      {/* 3-Step Visual Workflow Banner for Employers */}
      {isCompany && (
        <Card>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <strong style={{ fontSize: '15px', color: '#0f172a' }}>
                ⚡ SkillCam Visual Assessment Workflow
              </strong>
              <p className="text-muted" style={{ margin: '3px 0 0', fontSize: '13px' }}>
                From AI model training to hiring TVET candidates in 3 structured steps:
              </p>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 14,
              marginTop: 6,
            }}
          >
            {/* STEP 1 */}
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 8,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <span className="badge badge-blue" style={{ fontSize: '11px', marginBottom: 6 }}>
                  Step 1: AI Vision
                </span>
                <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>
                  Train AI Model
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4 }}>
                  Record webcam samples to teach AI your workshop tools, safety gear, or specific hand postures.
                </div>
              </div>
              <Button size="sm" onClick={() => navigate('/company/ai-models/train')}>
                Train Model →
              </Button>
            </div>

            {/* STEP 2 */}
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 8,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <span className="badge badge-purple" style={{ fontSize: '11px', marginBottom: 6 }}>
                  Step 2: Standards
                </span>
                <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>
                  Create Assessment Module
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4 }}>
                  Bind your AI model with candidate instructions, duration (e.g. 10s), pass score, and SOP rules.
                </div>
              </div>
              <Button size="sm" onClick={() => navigate('/company/assessment-modules/new')}>
                Create Module →
              </Button>
            </div>

            {/* STEP 3 */}
            <div
              style={{
                padding: '14px 16px',
                borderRadius: 8,
                background: '#f8fafc',
                border: '1px solid #e2e8f0',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div>
                <span className="badge badge-green" style={{ fontSize: '11px', marginBottom: 6 }}>
                  Step 3: Recruitment
                </span>
                <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>
                  Publish Job Vacancy
                </div>
                <div style={{ fontSize: '12px', color: '#64748b', marginTop: 4 }}>
                  Select your custom assessment modules. Applicants perform live in SkillCam before you review scores.
                </div>
              </div>
              <Button size="sm" variant="primary" onClick={() => navigate('/company/jobs/new')}>
                Post Job Vacancy →
              </Button>
            </div>
          </div>
        </Card>
      )}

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
