import { useState, useRef, useMemo } from 'react';

export default function Input({
  label,
  error,
  required,
  id,
  clearable = true,
  onClear,
  suffix,
  suggestions = [],
  onSelectSuggestion,
  className = '',
  type = 'text',
  style,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const inputRef = useRef(null);
  const inputId = id || props.name;
  const cleanLabel = label ? label.replace(/\s*\*+$/, '') : '';
  const isPassword = type === 'password';
  const effectiveType = isPassword ? (showPassword ? 'text' : 'password') : type;

  const hasValue = props.value !== undefined && props.value !== null && String(props.value).length > 0;
  const canClear = clearable && hasValue && !props.disabled && !props.readOnly;
  const showPasswordToggle = isPassword && !props.disabled;

  const query = String(props.value ?? '').trim();
  const filteredSuggestions = useMemo(() => {
    if (!Array.isArray(suggestions) || suggestions.length === 0) return [];
    const q = query.toLowerCase();
    const list = q
      ? suggestions.filter((s) => String(s).toLowerCase().includes(q) && String(s).toLowerCase() !== q)
      : suggestions;
    return list.slice(0, 7);
  }, [suggestions, query]);

  const showSuggestions = focused && !props.disabled && !props.readOnly && filteredSuggestions.length > 0;

  const selectSuggestion = (text) => {
    setFocused(false);
    setActiveIndex(-1);
    if (onSelectSuggestion) {
      onSelectSuggestion(text);
    } else if (props.onChange) {
      props.onChange({
        target: {
          name: props.name || 'search',
          value: text,
        },
      });
    }
  };

  const renderHighlighted = (text) => {
    const str = String(text);
    if (!query) return str;
    const idx = str.toLowerCase().indexOf(query.toLowerCase());
    if (idx === -1) return str;
    const before = str.slice(0, idx);
    const match = str.slice(idx, idx + query.length);
    const after = str.slice(idx + query.length);
    return (
      <>
        {before}
        <strong style={{ color: '#0f172a', fontWeight: 700 }}>{match}</strong>
        {after}
      </>
    );
  };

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
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  // Calculate dynamic right padding based on visible suffix action buttons
  let buttonCount = 0;
  if (canClear) buttonCount += 1;
  if (showPasswordToggle) buttonCount += 1;
  const rightPadding = buttonCount === 2 ? 64 : buttonCount === 1 ? 36 : undefined;

  return (
    <div className="field">
      {label && (
        <label htmlFor={inputId}>
          {cleanLabel}
          {required && <span className="required"> *</span>}
        </label>
      )}
      <div className="input-wrapper" style={{ position: 'relative', display: 'flex', alignItems: 'center', width: '100%' }}>
        <input
          ref={inputRef}
          id={inputId}
          className={`input ${className}`.trim()}
          required={required}
          type={effectiveType}
          autoComplete={suggestions.length > 0 ? 'off' : props.autoComplete}
          style={{
            ...(style || {}),
            ...(rightPadding ? { paddingRight: `${rightPadding}px` } : {}),
          }}
          onFocus={(e) => {
            setFocused(true);
            setActiveIndex(-1);
            if (onFocus) onFocus(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            setActiveIndex(-1);
            if (onBlur) onBlur(e);
          }}
          onKeyDown={(e) => {
            if (showSuggestions) {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIndex((prev) => (prev + 1) % filteredSuggestions.length);
                return;
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIndex((prev) => (prev <= 0 ? filteredSuggestions.length - 1 : prev - 1));
                return;
              }
              if (e.key === 'Enter' && activeIndex >= 0 && filteredSuggestions[activeIndex]) {
                e.preventDefault();
                selectSuggestion(filteredSuggestions[activeIndex]);
                return;
              }
              if (e.key === 'Escape') {
                setFocused(false);
                return;
              }
            }
            if (onKeyDown) onKeyDown(e);
          }}
          {...props}
        />
        {showSuggestions && (
          <div className="input-suggestions-dropdown" role="listbox">
            {filteredSuggestions.map((item, idx) => (
              <button
                key={item}
                type="button"
                role="option"
                aria-selected={idx === activeIndex}
                className={`input-suggestion-item${idx === activeIndex ? ' active' : ''}`}
                onMouseDown={(e) => {
                  e.preventDefault();
                  selectSuggestion(item);
                }}
              >
                <svg className="input-suggestion-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <span>{renderHighlighted(item)}</span>
              </button>
            ))}
          </div>
        )}
        {(canClear || showPasswordToggle || suffix) && (
          <div
            className="input-suffix-group"
            style={{
              position: 'absolute',
              right: 8,
              top: '50%',
              transform: 'translateY(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            {canClear && (
              <button
                type="button"
                tabIndex={-1}
                aria-label="Clear input"
                className="input-action-btn input-clear-btn"
                onClick={handleClear}
                title="Clear"
              >
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            )}
            {showPasswordToggle && (
              <button
                type="button"
                tabIndex={-1}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="input-action-btn input-password-toggle-btn"
                onClick={(e) => {
                  e.preventDefault();
                  setShowPassword((prev) => !prev);
                }}
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
                    <line x1="1" y1="1" x2="23" y2="23"></line>
                  </svg>
                ) : (
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                    <circle cx="12" cy="12" r="3"></circle>
                  </svg>
                )}
              </button>
            )}
            {suffix}
          </div>
        )}
      </div>
      {error && <div className="field-error">{error}</div>}
    </div>
  );
}
