import Breadcrumbs from './Breadcrumbs';

export default function PageHeader({ title, action, breadcrumbs, center = false }) {
  return (
    <div style={{ marginBottom: 'var(--space-4)' }}>
      <Breadcrumbs items={breadcrumbs} center={center} />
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
