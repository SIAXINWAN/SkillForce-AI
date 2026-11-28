export const SALARY_FILTER_OPTIONS = [
  { value: '', label: 'Any salary' },
  { value: '1000', label: 'RM 1,000+ / mo' },
  { value: '1500', label: 'RM 1,500+ / mo' },
  { value: '2000', label: 'RM 2,000+ / mo' },
  { value: '3000', label: 'RM 3,000+ / mo' },
  { value: '5000', label: 'RM 5,000+ / mo' },
];

export function formatSalaryRange(min, max) {
  const hasMin = min !== null && min !== undefined && min !== '';
  const hasMax = max !== null && max !== undefined && max !== '';
  const fmt = (val) => `RM ${Number(val).toLocaleString('en-MY', { maximumFractionDigits: 0 })}`;

  if (hasMin && hasMax) {
    if (Number(min) === Number(max)) return `${fmt(min)} / month`;
    return `${fmt(min)} – ${fmt(max)} / month`;
  }
  if (hasMin) return `From ${fmt(min)} / month`;
  if (hasMax) return `Up to ${fmt(max)} / month`;
  return 'Negotiable';
}
