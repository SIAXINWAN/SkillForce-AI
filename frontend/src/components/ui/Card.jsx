export default function Card({ title, children, className = '' }) {
  return (
    <div className={`card ${className}`.trim()}>
      {title && <h2 style={{ marginBottom: 12 }}>{title}</h2>}
      {children}
    </div>
  );
}