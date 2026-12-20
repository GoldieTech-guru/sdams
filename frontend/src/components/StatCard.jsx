import { Link } from 'react-router-dom';

const TONES = {
  brand: 'bg-brand-100 text-brand-800',
  amber: 'bg-amber-100 text-amber-800',
  emerald: 'bg-emerald-100 text-emerald-800',
  orange: 'bg-orange-100 text-orange-800',
};

// Use inside a <dl>. The label and value stay direct children so screen readers read them as a pair.
export default function StatCard({ icon: Icon, label, value, tone = 'brand', to, linkLabel = 'Open' }) {
  return (
    <div className="relative rounded-xl border border-line bg-white p-5 shadow-sm shadow-brand-900/5">
      <span
        aria-hidden="true"
        className={`absolute right-5 top-5 flex h-10 w-10 items-center justify-center rounded-lg ${TONES[tone]}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <dt className="pr-14 text-sm font-medium text-ink-soft">{label}</dt>
      <dd className="mt-3 font-serif text-4xl font-semibold text-brand-950">{value}</dd>
      {to && (
        <Link to={to} className="mt-3 inline-block text-sm font-medium text-brand-800 underline underline-offset-4">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}