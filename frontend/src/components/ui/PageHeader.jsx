import { Link } from 'react-router-dom';

export default function PageHeader({ title, action, breadcrumbs, center = false }) {
  return (
    <div style={{ marginBottom: 'var(--space-4)' }}>
      {breadcrumbs && breadcrumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="breadcrumbs">
          {breadcrumbs.map((item, idx) => {
            const isLast = idx === breadcrumbs.length - 1;
            return (
              <span key={idx} className="breadcrumb-item">
                {idx > 0 && <span className="breadcrumb-sep" aria-hidden="true">/</span>}
                {item.to && !isLast ? (
                  <Link to={item.to} className="breadcrumb-link">
                    {item.label}
                  </Link>
                ) : (
                  <span className="breadcrumb-current">{item.label}</span>
                )}
              </span>
            );
          })}
        </nav>
      )}
      <div
        className="page-header"
        style={{
          marginBottom: 0,
          ...(center && { justifyContent: 'center', textAlign: 'center' }),
        }}
      >
        <h1 style={{ ...(center && { flex: 1, textAlign: 'center', margin: 0, marginTop: 20, fontSize: 30 }) }}>
          {title}
        </h1>
        {center ? <div>{action}</div> : action}
      </div>
    </div>
  );
}
