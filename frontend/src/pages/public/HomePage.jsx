import {
  ArrowRight,
  Bell,
  CalendarCheck,
  ClipboardCheck,
  FileCheck2,
  FileLock2,
  History,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import StatusBadge from '../../components/StatusBadge';
import LinkButton from '../../components/ui/LinkButton';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { BRAND_GRADIENT, HERO_BUTTON, HERO_BUTTON_OUTLINE } from '../../utils/theme';

const TRUST = [
  { Icon: ShieldCheck, text: 'Private, role-based access' },
  { Icon: History, text: 'Full audit trail' },
  { Icon: Bell, text: 'Instant notifications' },
];

const STEPS = [
  {
    Icon: UserPlus,
    title: 'Create your account',
    text: 'Register with your email. Your account only ever shows your own information.',
  },
  {
    Icon: CalendarCheck,
    title: 'Book an appointment',
    text: 'Pick an open time. A slot can only be held by one person, so what you book is yours.',
  },
  {
    Icon: FileCheck2,
    title: 'Upload and follow your documents',
    text: 'Officers review each document. If something needs fixing, you are told exactly what.',
  },
];

const FEATURES = [
  {
    Icon: FileLock2,
    tone: 'bg-brand-100 text-brand-800',
    title: 'Private document storage',
    text: 'Files are kept out of public reach and only handed back to you, or to staff reviewing them.',
  },
  {
    Icon: ShieldCheck,
    tone: 'bg-emerald-100 text-emerald-800',
    title: 'Files are checked, not trusted',
    text: 'Uploads are verified by their actual content, not just their name.',
  },
  {
    Icon: History,
    tone: 'bg-amber-100 text-amber-800',
    title: 'A record of every step',
    text: 'Sign-ins, uploads, downloads, and decisions are logged, and the log cannot be edited.',
  },
];

function SamplePreview() {
  return (
    <div aria-hidden="true" className="rounded-2xl bg-white p-6 shadow-2xl shadow-black/30">
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Your appointment</p>

      <div className="mt-3 flex items-start justify-between gap-3">
        <div>
          <p className="font-medium text-ink">Document Verification Interview</p>
          <p className="mt-0.5 text-sm text-ink-soft">Tue 12 Jan 2027, 10:00 (Lagos)</p>
        </div>
        <StatusBadge status="CONFIRMED" />
      </div>

      <hr className="my-5 border-line" />

      <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Your documents</p>
      <ul className="mt-3 space-y-3 text-sm">
        <li className="flex items-center justify-between gap-3">
          <span className="text-ink">Identification document</span>
          <StatusBadge status="APPROVED" />
        </li>
        <li className="flex items-center justify-between gap-3">
          <span className="text-ink">Proof of address</span>
          <StatusBadge status="NEEDS_CORRECTION" />
        </li>
        <li className="flex items-center justify-between gap-3">
          <span className="text-ink">Academic certificate</span>
          <StatusBadge status="PENDING" />
        </li>
      </ul>

      <p className="mt-5 rounded-lg bg-accent-100/70 p-3 text-xs text-ink-soft">
        <span className="font-semibold text-ink">Reviewer note:</span> The address page is missing. Please
        upload the full document.
      </p>
    </div>
  );
}

export default function HomePage() {
  useDocumentTitle('');

  return (
    <>
      <section className="relative overflow-hidden text-white" style={{ backgroundImage: BRAND_GRADIENT }}>
        <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-white/5" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-accent-400/10" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-24">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-sm font-medium text-accent-400">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              Secure document and appointment management
            </p>
            <h1 className="mt-5 text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
              Book your appointment. Submit your documents. Follow every step.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-brand-100">
              One place to schedule a visit, send the papers it needs, and see exactly where each one
              stands, with clear feedback from the people reviewing them.
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className={HERO_BUTTON}>
                Create an account
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
              <Link to="/login" className={HERO_BUTTON_OUTLINE}>
                Sign in
              </Link>
            </div>

            <ul className="mt-10 flex flex-wrap gap-x-6 gap-y-3 text-sm text-brand-100">
              {TRUST.map(({ Icon, text }) => (
                <li key={text} className="flex items-center gap-2">
                  <Icon className="h-4 w-4 text-accent-400" aria-hidden="true" />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <SamplePreview />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-semibold tracking-tight">How it works</h2>
        <p className="mt-2 max-w-2xl text-ink-soft">Three simple steps from sign-up to a decision.</p>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map(({ Icon, title, text }, index) => (
            <li key={title} className="rounded-xl border border-line bg-white p-6 shadow-sm shadow-brand-900/5">
              <div className="flex items-center justify-between">
                <span className="flex h-11 w-11 items-center justify-center rounded-lg bg-brand-100 text-brand-800">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-800 text-sm font-semibold text-white">
                  {index + 1}
                </span>
              </div>
              <h3 className="mt-5 text-lg font-semibold">{title}</h3>
              <p className="mt-2 text-ink-soft">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-y border-line bg-white">
        <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="text-3xl font-semibold tracking-tight">Built to protect your information</h2>
            <Link to="/security" className="text-sm font-medium text-brand-800 underline underline-offset-4">
              Read the details
            </Link>
          </div>
          <ul className="mt-8 grid gap-6 md:grid-cols-3">
            {FEATURES.map(({ Icon, tone, title, text }) => (
              <li key={title} className="rounded-xl border border-line bg-paper p-6">
                <span className={`flex h-11 w-11 items-center justify-center rounded-lg ${tone}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-ink-soft">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-line bg-white p-6 shadow-sm shadow-brand-900/5 sm:p-8">
          <div className="flex items-start gap-4">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-100 text-accent-600">
              <ClipboardCheck className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-xl font-semibold">Working for the organisation?</h2>
              <p className="mt-1 text-ink-soft">
                Verification officers and administrators have their own workspace.
              </p>
            </div>
          </div>
          <LinkButton to="/staff">Staff sign in</LinkButton>
        </div>
      </section>

      <section className="text-center text-white" style={{ backgroundImage: BRAND_GRADIENT }}>
        <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
          <h2 className="text-3xl font-semibold tracking-tight text-white">Ready to get started?</h2>
          <p className="mx-auto mt-3 max-w-xl text-brand-100">Creating an account takes about a minute.</p>
          <Link to="/register" className={`${HERO_BUTTON} mt-8`}>
            Create an account
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
    </>
  );
}