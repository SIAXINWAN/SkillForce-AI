export default function Textarea({ label, error, required, id, rows = 4, ...props }) {
  const fieldId = id || props.name;
  const cleanLabel = label ? label.replace(/\s*\*+$/, '') : '';
  return (
    <div className="field">
      {label && (
        <label htmlFor={fieldId}>
          {cleanLabel}
          {required && <span className="required"> *</span>}
        </label>
      )}
      <textarea id={fieldId} className="input textarea" rows={rows} required={required} {...props} />
      {error && <div className="field-error">{error}</div>}
    </div>
  );
}