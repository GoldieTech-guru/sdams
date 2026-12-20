import { ShieldCheck } from 'lucide-react';
import { BRAND_GRADIENT } from '../utils/theme';

// The layout for sign-in and registration: the form, plus a brand panel on larger screens.
export default function AuthShell({ title, subtitle, panelTitle, points, children }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="grid overflow-hidden rounded-2xl border border-line bg-white shadow-xl shadow-brand-900/10 md:grid-cols-5">
        <div className="p-6 sm:p-10 md:col-span-3">
          <h1 className="text-3xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-2 text-ink-soft">{subtitle}</p>}
          {children}
        </div>

        <aside
          className="relative hidden overflow-hidden p-10 text-white md:order-first md:col-span-2 md:block"
          style={{ backgroundImage: BRAND_GRADIENT }}
        >
          <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/5" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-20 -left-10 h-56 w-56 rounded-full bg-accent-400/10" />
          <div className="relative">
            <ShieldCheck className="h-10 w-10 text-accent-400" aria-hidden="true" />
            <p className="mt-5 font-serif text-2xl font-semibold">{panelTitle}</p>
            <ul className="mt-8 space-y-5">
              {points.map(({ Icon, text }) => (
                <li key={text} className="flex gap-3 text-brand-100">
                  <Icon className="mt-0.5 h-5 w-5 shrink-0 text-accent-400" aria-hidden="true" />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}