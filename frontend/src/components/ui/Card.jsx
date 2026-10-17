export default function Card({ title, children }) {
  return (
    <div className="card">
      {title && <h2 style={{ marginBottom: 12 }}>{title}</h2>}
      {children}
    </div>
  );
}