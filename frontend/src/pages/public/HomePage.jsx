import { CalendarCheck, FileLock2, History, UserPlus, FileCheck2, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router-dom';
import LinkButton from '../../components/ui/LinkButton';
import StatusBadge from '../../components/StatusBadge';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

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

const HIGHLIGHTS = [
  {
    Icon: FileLock2,
    title: 'Private document storage',
    text: 'Files are kept out of public reach and only handed back to you, or to staff reviewing them.',
  },
  {
    Icon: ShieldCheck,
    title: 'Files are checked, not trusted',
    text: 'Uploads are verified by their actual content, not just their name.',
  },
  {
    Icon: History,
    title: 'A record of every step',
    text: 'Sign-ins, uploads, downloads, and decisions are logged, and the log cannot be edited.',
  },
];

function SamplePreview() {
  return (
    <div
      aria-hidden="true"
      className="rounded-xl border border-line bg-white p-5 shadow-lg shadow-brand-900/5"
    >
      <p className="text-xs font-semibold uppercase tracking-wider text-ink-faint">Sample view</p>

      <div className="mt-4">
        <p className="text-sm font-medium text-ink">Document Verification Interview</p>
        <p className="mt-0.5 text-sm text-ink-soft">Tue 12 Jan 2027, 10:00 (Lagos)</p>
        <StatusBadge status="CONFIRMED" className="mt-2" />
      </div>

      <hr className="my-4 border-line" />

      <ul className="space-y-3 text-sm">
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

      <p className="mt-4 rounded-md bg-accent-100/60 p-3 text-xs text-ink-soft">
        <span className="font-semibold text-ink">Reviewer note:</span> The address page is missing.
        Please upload the full document.
      </p>
    </div>
  );
}

export default function HomePage() {
  useDocumentTitle('');

  return (
    <>
      <section className="border-b border-line">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wider text-accent-600">
              Secure document and appointment management
            </p>
            <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">
              Book your appointment. Submit your documents. Follow every step.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-ink-soft">
              One place to schedule a visit, send the papers it needs, and see exactly where each
              one stands, with clear feedback from the people reviewing them.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <LinkButton to="/register" size="lg">
                Create an account
              </LinkButton>
              <LinkButton to="/login" variant="secondary" size="lg">
                Sign in
              </LinkButton>
            </div>
            <p className="mt-6 text-sm text-ink-faint">
              This is an independent portfolio project. Everything in it is fictional.
            </p>
          </div>
          <SamplePreview />
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-3xl font-semibold tracking-tight">How it works</h2>
        <ol className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map(({ Icon, title, text }, index) => (
            <li key={title} className="rounded-lg border border-line bg-white p-6">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 text-brand-800">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-sm font-semibold text-ink-faint">Step {index + 1}</span>
              </div>
              <h3 className="mt-4 text-lg font-semibold">{title}</h3>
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
          <ul className="mt-8 grid gap-8 md:grid-cols-3">
            {HIGHLIGHTS.map(({ Icon, title, text }) => (
              <li key={title}>
                <Icon className="h-6 w-6 text-brand-700" aria-hidden="true" />
                <h3 className="mt-3 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-ink-soft">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16 text-center sm:px-6">
        <h2 className="text-3xl font-semibold tracking-tight">Ready to get started?</h2>
        <p className="mx-auto mt-3 max-w-xl text-ink-soft">
          Creating an account takes about a minute.
        </p>
        <LinkButton to="/register" size="lg" className="mt-6">
          Create an account
        </LinkButton>
      </section>
    </>
  );
}