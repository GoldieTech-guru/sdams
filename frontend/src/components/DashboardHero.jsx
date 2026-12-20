import { BRAND_GRADIENT } from '../utils/theme';

// The welcome banner at the top of each dashboard. Buttons go in as children.
export default function DashboardHero({ title, subtitle, children }) {
  return (
    <section
      className="relative mb-8 overflow-hidden rounded-2xl p-6 text-white shadow-lg shadow-brand-900/15 sm:p-8"
      style={{ backgroundImage: BRAND_GRADIENT }}
    >
      <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-56 w-56 rounded-full bg-white/5" />
      <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 right-1/4 h-48 w-48 rounded-full bg-accent-400/10" />
      <div className="relative">
        <h1 className="text-3xl font-semibold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-brand-100">{subtitle}</p>}
        {children && <div className="mt-6 flex flex-wrap gap-3">{children}</div>}
      </div>
    </section>
  );
}