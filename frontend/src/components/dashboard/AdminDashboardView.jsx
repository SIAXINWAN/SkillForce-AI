import { useNavigate } from 'react-router-dom';
import { LineTrendChart, DonutProgressChart, MetricCard } from './DashboardCharts';
import { Button, Card } from '../ui';
import { formatDate } from '../../utils/format';

export default function AdminDashboardView({ data }) {
  const navigate = useNavigate();
  const { cards = [], charts = {}, recent_activity = {} } = data;
  const recentUsers = recent_activity.users || [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      {/* Top Interactive Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
        {cards.map((c) => (
          <MetricCard
            key={c.key}
            label={c.label}
            value={c.value}
            subtext={c.subtext}
            link={c.link}
            badge={c.badge}
            badgeVariant={c.badgeVariant}
            onClick={() => c.link && navigate(c.link)}
          />
        ))}
      </div>

      {/* Analytics Visual Charts Section */}
      <div className="dashboard-chart-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(420px, 1fr))', gap: 20 }}>
        <LineTrendChart
          data={charts.user_growth}
          title="User Registration Growth Trend"
          subtitle="Monthly new TVET students and employer accounts"
        />

        <DonutProgressChart
          items={charts.ecosystem}
          title="Platform Ecosystem Breakdown"
          subtitle="Distribution of registered roles (excluding current admin)"
          totalLabel="Users"
        />
      </div>

      {/* Recent User Onboarding Activity */}
      <Card
        title="Recently Registered Members"
        actions={
          <Button size="sm" variant="secondary" onClick={() => navigate('/admin/users')}>
            Manage All Users →
          </Button>
        }
      >
        {recentUsers.length === 0 ? (
          <div className="text-muted" style={{ padding: '12px 0' }}>No recent users registered yet.</div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {recentUsers.map((u) => (
              <div
                key={u.id}
                onClick={() => navigate('/admin/users')}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  padding: '10px 14px',
                  borderRadius: 8,
                  background: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  cursor: 'pointer',
                  transition: 'background 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      background: u.role === 'company' ? '#10b981' : '#3b82f6',
                      color: '#fff',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '13px',
                      fontWeight: 700,
                    }}
                  >
                    {u.name?.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: '13px', color: '#1e293b' }}>{u.name}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>{u.email}</div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className={`badge ${u.role === 'company' ? 'badge-green' : 'badge-blue'}`}>
                    {u.role}
                  </span>
                  <span style={{ fontSize: '12px', color: '#94a3b8' }}>
                    {formatDate(u.created_at)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
