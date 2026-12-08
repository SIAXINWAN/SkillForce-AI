const COLORS = {
  pending: 'gray', draft: 'gray', new: 'gray', assigned: 'gray',
  shortlisted: 'blue', open: 'blue', in_progress: 'blue',
  interviewing: 'purple', submitted: 'purple',
  hold_kiv: 'orange', needs_correction: 'orange', correction_requested: 'orange',
  hired: 'green', approved: 'green', completed: 'green', active: 'green', valid: 'green',
  rejected: 'red', withdrawn: 'gray', cancelled: 'red', suspended: 'red', closed: 'red', revoked: 'red',
  passed: 'green', failed: 'red', not_done: 'gray',
  inactive: 'gray', uploaded: 'green', missing: 'red', paid: 'green',
  // Availability colors
  available: 'green',
  busy: 'orange',
  unavailable: 'red',
  // Achievement colors
  badge: 'blue',
  certificate: 'purple',
  student: 'blue',
  company: 'purple',
};

const LABELS = { hold_kiv: 'Hold/KIV', withdrawn: 'Withdrawn by Student' };

const SIZES = {
  sm: { padding: '2px 8px', fontSize: '0.75em', minWidth: 'auto' },
  md: { padding: '4px 10px', fontSize: '0.875em', minWidth: 'auto' },
  lg: { padding: '6px 12px', fontSize: '1em', minWidth: 'auto' },
};

export default function Badge({ status, size = 'sm' }) {
  const color = COLORS[status] || 'gray';
  const label = LABELS[status] || String(status).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  const style = SIZES[size] || SIZES.sm;
  return (
    <span className={`badge badge-${color}`} style={{...style}}>
      {label}
    </span>
  );
}
