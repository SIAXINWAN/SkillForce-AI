export default function Select({ label, error, required, options = [], id, ...props }) {
  const selectId = id || props.name;
  const cleanLabel = label ? label.replace(/\s*\*+$/, '') : '';
  return (
    <div className="field">
      {label && (
        <label htmlFor={selectId}>
          {cleanLabel}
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