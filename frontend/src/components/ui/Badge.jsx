const COLORS = {
  pending: 'gray', draft: 'gray', new: 'gray', assigned: 'gray',
  shortlisted: 'blue', open: 'blue', in_progress: 'blue',
  interviewing: 'purple', submitted: 'purple',
  hold_kiv: 'orange', needs_correction: 'orange', correction_requested: 'orange',
  hired: 'green', approved: 'green', completed: 'green', active: 'green',
  rejected: 'red', cancelled: 'red', suspended: 'red', closed: 'red',
  passed: 'green', failed: 'red', not_done: 'gray',
  inactive: 'gray', uploaded: 'green', missing: 'red',
};

const LABELS = { hold_kiv: 'Hold/KIV' };

export default function Badge({ status }) {
  const color = COLORS[status] || 'gray';
  const label = LABELS[status] || String(status).replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
  return <span className={`badge badge-${color}`}>{label}</span>;
}