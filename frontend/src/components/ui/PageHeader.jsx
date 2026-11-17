export default function PageHeader({ title, action, center = false }) {
  return (
    <div className="page-header" style={{ ...(center && { justifyContent: 'center', textAlign: 'center' }) }}>
      <h1 style={{ ...(center && { flex: 1, textAlign: 'center', margin: 0, marginTop: 20, fontSize: 30 }) }}>{title}</h1>
      {center ? <div>{action}</div> : action}
    </div>
  );
}