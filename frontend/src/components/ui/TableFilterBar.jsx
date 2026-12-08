import { useEffect, useState } from 'react';
import Input from './Input';
import useDebouncedValue from '../../hooks/useDebouncedValue';

export default function TableFilterBar({
  searchValue = '',
  onSearchChange,
  searchPlaceholder = 'Search…',
  searchSuggestions,
  onSelectSuggestion,
  filters = [],
  onReset,
}) {
  const [draft, setDraft] = useState(searchValue);
  const debouncedSearch = useDebouncedValue(draft, 300);
  const hasActiveFilters = filters.some((filter) => filter.value !== '' && filter.value !== null && filter.value !== undefined);

  useEffect(() => setDraft(searchValue), [searchValue]);
  useEffect(() => {
    if (debouncedSearch !== searchValue) onSearchChange?.(debouncedSearch);
  }, [debouncedSearch]);

  const reset = () => {
    setDraft('');
    onSearchChange?.('');
    filters.forEach((filter) => filter.onChange(''));
    onReset?.();
  };

  return (
    <div className="table-filter-bar">
      {onSearchChange && (
        <div className="table-filter-search">
          <svg className="table-filter-search-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <Input
            name="search"
            aria-label="Search"
            placeholder={searchPlaceholder}
            value={draft}
            suggestions={searchSuggestions}
            onSelectSuggestion={onSelectSuggestion ? (value) => { setDraft(value); onSelectSuggestion(value); } : undefined}
            onChange={(event) => setDraft(event.target.value)}
            className="table-filter-search-input"
            style={{ height: 40, paddingLeft: 38, borderRadius: 8 }}
          />
        </div>
      )}
      <div className="table-filter-controls">
        {filters.map((filter) => {
          const label = filter.label || filter.placeholder;

          return filter.type === 'date' || filter.type === 'number' ? (
            <label key={filter.name} className="table-filter-field">
              {label && <span>{label}</span>}
              <input
                className="input table-filter-select"
                type={filter.type}
                aria-label={label}
                title={filter.placeholder}
                value={filter.value}
                min={filter.min}
                max={filter.max}
                step={filter.step}
                onChange={(event) => filter.onChange(event.target.value)}
              />
            </label>
          ) : filter.type === 'checkbox' ? (
            <label key={filter.name} className="table-filter-checkbox">
              <input type="checkbox" checked={Boolean(filter.value)} onChange={(event) => filter.onChange(event.target.checked ? filter.checkedValue ?? '1' : '')} />
              <span>{filter.placeholder}</span>
            </label>
          ) : (
            <label key={filter.name} className="table-filter-field">
              {label && <span>{label}</span>}
              <select
                className={`input table-filter-select ${filter.className || ''}`.trim()}
                aria-label={label}
                title={filter.title || filter.placeholder}
                value={filter.value}
                onChange={(event) => filter.onChange(event.target.value)}
              >
                {filter.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
              </select>
            </label>
          );
        })}
        {hasActiveFilters && (
          <button type="button" className="table-filter-reset" onClick={reset}>Reset</button>
        )}
      </div>
    </div>
  );
}
