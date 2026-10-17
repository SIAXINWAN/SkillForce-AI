export default function Input({ label, error, required, id, ...props }) {
  const inputId = id || props.name;
  return (
    <div className="field">
      {label && (
        <label htmlFor={inputId}>
          {label}
          {required && <span className="required"> *</span>}
        </label>
      )}
      <input id={inputId} className="input" required={required} {...props} />
      {error && <div className="field-error">{error}</div>}
    </div>
  );
}