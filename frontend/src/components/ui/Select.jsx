export default function Select({ label, error, required, options = [], id, ...props }) {
  const selectId = id || props.name;
  return (
    <div className="field">
      {label && (
        <label htmlFor={selectId}>
          {label}
          {required && <span className="required"> *</span>}
        </label>
      )}
      <select id={selectId} className="input" required={required} {...props}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
      {error && <div className="field-error">{error}</div>}
    </div>
  );
}