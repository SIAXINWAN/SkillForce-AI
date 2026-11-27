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
