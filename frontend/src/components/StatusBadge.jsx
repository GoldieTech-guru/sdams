const STATUSES = {
  BOOKED: ['Booked', 'bg-brand-100 text-brand-800 ring-brand-200'],
  CONFIRMED: ['Confirmed', 'bg-emerald-50 text-emerald-800 ring-emerald-200'],
  COMPLETED: ['Completed', 'bg-slate-100 text-slate-700 ring-slate-200'],
  CANCELLED: ['Cancelled', 'bg-slate-100 text-slate-600 ring-slate-200'],
  NO_SHOW: ['Missed', 'bg-amber-50 text-amber-800 ring-amber-200'],
  PENDING: ['Pending review', 'bg-amber-50 text-amber-800 ring-amber-200'],
  APPROVED: ['Approved', 'bg-emerald-50 text-emerald-800 ring-emerald-200'],
  REJECTED: ['Rejected', 'bg-red-50 text-red-800 ring-red-200'],
  NEEDS_CORRECTION: ['Needs correction', 'bg-orange-50 text-orange-800 ring-orange-200'],
};

// The label is always text, so status never depends on colour alone.
export default function StatusBadge({ status, className = '' }) {
  const [label, style] = STATUSES[status] || [status, 'bg-slate-100 text-slate-700 ring-slate-200'];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${style} ${className}`}
    >
      {label}
    </span>
  );
}