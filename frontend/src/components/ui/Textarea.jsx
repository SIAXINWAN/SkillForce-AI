import { useRef } from 'react';

export default function Textarea({
  label,
  error,
  required,
  id,
  rows = 4,
  clearable = true,
  onClear,
  style,
  ...props
}) {
  const textareaRef = useRef(null);
  const fieldId = id || props.name;
  const cleanLabel = label ? label.replace(/\s*\*+$/, '') : '';
  const hasValue = props.value !== undefined && props.value !== null && String(props.value).length > 0;
  const canClear = clearable && hasValue && !props.disabled && !props.readOnly;

  const handleClear = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onClear) {
      onClear();
    } else if (props.onChange && props.name) {
      props.onChange({
        target: {
          name: props.name,
          value: '',
        },
      });
    }
    if (textareaRef.current) {
      textareaRef.current.focus();
    }
  };

  return (
    <div className="field">
      {label && (
        <label htmlFor={fieldId}>
          {cleanLabel}
          {required && <span className="required"> *</span>}
        </label>
      )}
      <div className="input-wrapper" style={{ position: 'relative', width: '100%' }}>
        <textarea
          ref={textareaRef}
          id={fieldId}
          className="input textarea"
          rows={rows}
          required={required}
          style={{
            ...(canClear ? { paddingRight: 34 } : {}),
            ...style,
          }}
          {...props}
        />
        {canClear && (
          <button
            type="button"
            className="input-clear-btn"
            onClick={handleClear}
            title="Clear"
            aria-label={`Clear ${cleanLabel || 'text'}`}
            tabIndex={-1}
            style={{
              position: 'absolute',
              right: 8,
              top: 8,
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: '#94a3b8',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 4,
              borderRadius: '50%',
              transition: 'color 0.15s, background-color 0.15s',
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.color = '#475569';
              e.currentTarget.style.backgroundColor = '#f1f5f9';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.color = '#94a3b8';
              e.currentTarget.style.backgroundColor = 'transparent';
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
      </div>
      {error && <div className="field-error">{error}</div>}
    </div>
  );
}
