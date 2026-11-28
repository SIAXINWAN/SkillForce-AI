import { Link } from 'react-router-dom';

export default function Breadcrumbs({ items, center = false }) {
  if (!items || items.length === 0) return null;

  return (
    <nav
      aria-label="Breadcrumb"
      className="breadcrumbs"
      style={center ? { justifyContent: 'center' } : undefined}
    >
      {items.map((item, idx) => {
        const isLast = idx === items.length - 1;
        return (
          <span key={idx} className="breadcrumb-item">
            {idx > 0 && <span className="breadcrumb-sep" aria-hidden="true">/</span>}
            {!isLast && item.to ? (
              <Link to={item.to} className="breadcrumb-link">
                {item.label}
              </Link>
            ) : !isLast && item.onClick ? (
              <button
                type="button"
                onClick={item.onClick}
                className="breadcrumb-link"
                style={{ background: 'none', border: 0, padding: 0, font: 'inherit' }}
              >
                {item.label}
              </button>
            ) : (
              <span className="breadcrumb-current">{item.label}</span>
            )}
          </span>
        );
      })}
    </nav>
  );
}
