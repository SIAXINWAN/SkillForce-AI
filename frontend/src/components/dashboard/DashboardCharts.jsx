import { useState } from 'react';

/**
 * MetricCard: Interactive summary card with hover effects, badges, and click-through navigation
 */
export function MetricCard({ label, value, subtext, link, badge, badgeVariant = 'blue', onClick }) {
  const [hovered, setHovered] = useState(false);

  const badgeColors = {
    blue: { bg: '#eff6ff', text: '#2563eb', border: '#bfdbfe' },
    purple: { bg: '#f5f3ff', text: '#7c3aed', border: '#ddd6fe' },
    green: { bg: '#f0fdf4', text: '#16a34a', border: '#bbf7d0' },
    yellow: { bg: '#fffbeb', text: '#d97706', border: '#fde68a' },
    neutral: { bg: '#f8fafc', text: '#64748b', border: '#e2e8f0' },
  };

  const currentBadge = badgeColors[badgeVariant] || badgeColors.blue;

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: '#ffffff',
        borderRadius: 12,
        padding: '18px 20px',
        border: `1px solid ${hovered ? '#3b82f6' : '#e2e8f0'}`,
        boxShadow: hovered ? '0 10px 15px -3px rgba(59, 130, 246, 0.1), 0 4px 6px -4px rgba(59, 130, 246, 0.1)' : '0 1px 3px rgba(0,0,0,0.05)',
        cursor: link ? 'pointer' : 'default',
        transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        position: 'relative',
        transform: hovered && link ? 'translateY(-2px)' : 'none',
      }}
      title={link ? `Click to view ${label}` : undefined}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10 }}>
        <span style={{ fontSize: '13px', fontWeight: 600, color: '#64748b', letterSpacing: '-0.01em' }}>
          {label}
        </span>
        {badge && (
          <span
            style={{
              fontSize: '11px',
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: 9999,
              background: currentBadge.bg,
              color: currentBadge.text,
              border: `1px solid ${currentBadge.border}`,
            }}
          >
            {badge}
          </span>
        )}
      </div>

      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: '28px', fontWeight: 700, color: '#0f172a', lineHeight: 1.1 }}>
          {value}
        </span>
      </div>

      <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '12px', color: '#94a3b8' }}>{subtext}</span>
        {link && (
          <span
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: hovered ? '#2563eb' : '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              gap: 2,
              transition: 'color 0.15s ease',
            }}
          >
            Details →
          </span>
        )}
      </div>
    </div>
  );
}

/**
 * LineTrendChart: Pure SVG smooth trend graph for monthly growth / activity
 */
export function LineTrendChart({ data = [], title, subtitle }) {
  if (!data || data.length === 0) return null;

  const maxVal = Math.max(
    ...data.map((d) => Math.max(d.students ?? 0, d.companies ?? 0)),
    5
  );

  const width = 500;
  const height = 180;
  const paddingX = 40;
  const paddingY = 25;

  const chartW = width - paddingX * 2;
  const chartH = height - paddingY * 2;

  const getPoints = (key) =>
    data.map((d, idx) => {
      const x = paddingX + (idx / (data.length - 1 || 1)) * chartW;
      const val = d[key] ?? 0;
      const y = height - paddingY - (val / maxVal) * chartH;
      return { x, y, val, label: d.month };
    });

  const studentPoints = getPoints('students');
  const companyPoints = getPoints('companies');

  const makePath = (points) => {
    if (points.length === 0) return '';
    return points.reduce((acc, p, i) => `${acc} ${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`, '');
  };

  const makeArea = (points) => {
    if (points.length === 0) return '';
    const linePath = makePath(points);
    const last = points[points.length - 1];
    const first = points[0];
    const baseY = height - paddingY;
    return `${linePath} L ${last.x} ${baseY} L ${first.x} ${baseY} Z`;
  };

  return (
    <div style={{ background: '#fff', padding: '20px', borderRadius: 12, border: '1px solid #e2e8f0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{title}</h3>
          {subtitle && <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748b' }}>{subtitle}</p>}
        </div>
        <div style={{ display: 'flex', gap: 14, fontSize: '12px', fontWeight: 600 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#3b82f6' }} />
            <span style={{ color: '#475569' }}>Students</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 10, height: 10, borderRadius: '50%', background: '#8b5cf6' }} />
            <span style={{ color: '#475569' }}>Companies</span>
          </div>
        </div>
      </div>

      <div style={{ width: '100%', overflowX: 'auto' }}>
        <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 'auto', display: 'block' }}>
          <defs>
            <linearGradient id="studentGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.25" />
              <stop offset="100%" stopColor="#3b82f6" stopOpacity="0.0" />
            </linearGradient>
            <linearGradient id="companyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#8b5cf6" stopOpacity="0.2" />
              <stop offset="100%" stopColor="#8b5cf6" stopOpacity="0.0" />
            </linearGradient>
          </defs>

          {/* Grid lines */}
          {[0, 0.5, 1].map((ratio) => {
            const y = height - paddingY - ratio * chartH;
            return (
              <g key={ratio}>
                <line x1={paddingX} y1={y} x2={width - paddingX} y2={y} stroke="#f1f5f9" strokeWidth="1" strokeDasharray="3 3" />
                <text x={paddingX - 8} y={y + 3} textAnchor="end" fontSize="10" fill="#94a3b8">
                  {Math.round(ratio * maxVal)}
                </text>
              </g>
            );
          })}

          {/* Student Area & Line */}
          <path d={makeArea(studentPoints)} fill="url(#studentGrad)" />
          <path d={makePath(studentPoints)} fill="none" stroke="#3b82f6" strokeWidth="2.5" strokeLinecap="round" />
          {studentPoints.map((p, i) => (
            <circle key={`s-${i}`} cx={p.x} cy={p.y} r="3.5" fill="#3b82f6" stroke="#fff" strokeWidth="2" />
          ))}

          {/* Company Area & Line */}
          <path d={makeArea(companyPoints)} fill="url(#companyGrad)" />
          <path d={makePath(companyPoints)} fill="none" stroke="#8b5cf6" strokeWidth="2.5" strokeLinecap="round" />
          {companyPoints.map((p, i) => (
            <circle key={`c-${i}`} cx={p.x} cy={p.y} r="3.5" fill="#8b5cf6" stroke="#fff" strokeWidth="2" />
          ))}

          {/* X Axis labels */}
          {studentPoints.map((p, i) => (
            <text key={`x-${i}`} x={p.x} y={height - 6} textAnchor="middle" fontSize="10" fill="#64748b" fontWeight="500">
              {p.label}
            </text>
          ))}
        </svg>
      </div>
    </div>
  );
}

/**
 * FunnelBarChart: Recruitment & Hiring Pipeline Visualization
 */
export function FunnelBarChart({ stages = [], title, subtitle, onStageClick }) {
  if (!stages || stages.length === 0) return null;

  const maxCount = Math.max(...stages.map((s) => s.count), 1);

  return (
    <div style={{ background: '#fff', padding: '20px', borderRadius: 12, border: '1px solid #e2e8f0' }}>
      <div style={{ marginBottom: 16 }}>
        <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{title}</h3>
        {subtitle && <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748b' }}>{subtitle}</p>}
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {stages.map((s) => {
          const percent = Math.round((s.count / maxCount) * 100);
          return (
            <div
              key={s.stage}
              onClick={() => onStageClick && onStageClick(s.stage)}
              style={{ cursor: onStageClick ? 'pointer' : 'default' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '13px', fontWeight: 600, marginBottom: 5 }}>
                <span style={{ color: '#334155' }}>{s.stage}</span>
                <span style={{ color: s.color || '#2563eb' }}>{s.count} candidates</span>
              </div>
              <div style={{ width: '100%', height: '10px', background: '#f1f5f9', borderRadius: 6, overflow: 'hidden' }}>
                <div
                  style={{
                    width: `${Math.max(percent, 4)}%`,
                    height: '100%',
                    background: s.color || '#3b82f6',
                    borderRadius: 6,
                    transition: 'width 0.5s ease',
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/**
 * DonutProgressChart: Circular distribution breakdown
 */
export function DonutProgressChart({ items = [], title, subtitle, totalLabel = 'Total' }) {
  if (!items || items.length === 0) return null;

  const total = items.reduce((acc, curr) => acc + (curr.count || 0), 0);
  const size = 160;
  const strokeWidth = 18;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let accumulatedPercent = 0;

  return (
    <div style={{ background: '#fff', padding: '20px', borderRadius: 12, border: '1px solid #e2e8f0' }}>
      <div style={{ marginBottom: 14 }}>
        <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{title}</h3>
        {subtitle && <p style={{ margin: '3px 0 0', fontSize: '12px', color: '#64748b' }}>{subtitle}</p>}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
        <div style={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
          <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
            <circle
              cx={size / 2}
              cy={size / 2}
              r={radius}
              fill="transparent"
              stroke="#f1f5f9"
              strokeWidth={strokeWidth}
            />
            {total > 0 &&
              items.map((item, idx) => {
                const fraction = item.count / total;
                const strokeDasharray = `${fraction * circumference} ${circumference}`;
                const strokeDashoffset = -accumulatedPercent * circumference;
                accumulatedPercent += fraction;

                return (
                  <circle
                    key={idx}
                    cx={size / 2}
                    cy={size / 2}
                    r={radius}
                    fill="transparent"
                    stroke={item.color || '#3b82f6'}
                    strokeWidth={strokeWidth}
                    strokeDasharray={strokeDasharray}
                    strokeDashoffset={strokeDashoffset}
                    transform={`rotate(-90 ${size / 2} ${size / 2})`}
                  />
                );
              })}
          </svg>
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <span style={{ fontSize: '20px', fontWeight: 700, color: '#0f172a' }}>{total}</span>
            <span style={{ fontSize: '10px', color: '#64748b', textTransform: 'uppercase' }}>{totalLabel}</span>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1, minWidth: 120 }}>
          {items.map((it, idx) => (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: it.color }} />
                <span style={{ color: '#475569', fontWeight: 500 }}>{it.name || it.label}</span>
              </div>
              <span style={{ fontWeight: 600, color: '#0f172a' }}>{it.count}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
