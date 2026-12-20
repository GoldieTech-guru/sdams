import { CalendarCheck, FileLock2, History, ShieldCheck } from 'lucide-react';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const SECTIONS = [
  {
    Icon: ShieldCheck,
    title: 'Your account and sessions',
    points: [
      'Passwords are never stored. Only a one-way hash is kept, and passwords must be at least 12 characters.',
      'After you sign in, your session lives in a protected cookie that web page scripts cannot read, so a malicious script cannot steal it.',
      'Every action that changes something also needs a secret token tied to your session, and requests from other websites are refused.',
      'Sessions last 8 hours. Repeated failed sign-ins are slowed down automatically.',
    ],
  },
  {
    Icon: FileLock2,
    title: 'Your documents',
    points: [
      'Only PDF, JPEG, and PNG files up to 5 MB are accepted, and the file itself is inspected. A renamed file is refused.',
      'Files are stored privately under random names. There is no web address that leads straight to a file.',
      'A document can be opened only by you and by staff reviewing it. Anyone else is told it does not exist.',
      'If a document is rejected, you upload a replacement. The earlier version is kept on record.',
    ],
  },
  {
    Icon: CalendarCheck,
    title: 'Appointments',
    points: [
      'A time slot can be held by only one person. This is enforced by the database itself, even if two people click at the same instant.',
      'You can have up to 3 upcoming appointments and can change or cancel up to 12 hours before they start.',
    ],
  },
  {
    Icon: History,
    title: 'Accountability',
    points: [
      'Sign-ins, uploads, downloads, review decisions, and administrator actions are recorded in an audit log.',
      'The audit log is append-only. The database refuses to change or delete its entries.',
      'Staff access is limited by role: applicants, verification officers, and administrators each see only what their job requires.',
    ],
  },
];

export default function SecurityPage() {
  useDocumentTitle('Security and privacy');

  return (
    <div className="mx-auto max-w-5xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-semibold tracking-tight">Security and privacy</h1>
      <p className="mt-4 max-w-2xl text-lg text-ink-soft">
        A plain-language summary of how SDAMS protects the information you give it.
      </p>

      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {SECTIONS.map(({ Icon, title, points }, index) => (
          <section
            key={title}
            aria-labelledby={`security-${index}`}
            className="rounded-xl border border-line bg-white p-6 shadow-sm shadow-brand-900/5"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-100 text-brand-800">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h2 id={`security-${index}`} className="text-xl font-semibold">
                {title}
              </h2>
            </div>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-ink-soft marker:text-brand-400">
              {points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className="mt-10 rounded-2xl border border-line bg-brand-50 p-6 sm:p-8">
        <h2 className="text-xl font-semibold">On the roadmap</h2>
        <p className="mt-2 text-ink-soft">
          We keep strengthening SDAMS. Next on the list: email notifications, two-factor sign-in for
          staff, malware scanning and encryption for stored files, and a formal data-retention policy.
        </p>
      </section>
    </div>
  );
}