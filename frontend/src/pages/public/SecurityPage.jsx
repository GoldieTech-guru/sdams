import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const SECTIONS = [
  {
    title: 'Your account and sessions',
    points: [
      'Passwords are never stored. Only a one-way hash is kept, and passwords must be at least 12 characters.',
      'After you sign in, your session lives in a protected cookie that web page scripts cannot read, so a malicious script cannot steal it.',
      'Every action that changes something also needs a secret token tied to your session, and requests from other websites are refused.',
      'Sessions last 8 hours. Repeated failed sign-ins are slowed down automatically.',
    ],
  },
  {
    title: 'Your documents',
    points: [
      'Only PDF, JPEG, and PNG files up to 5 MB are accepted, and the file itself is inspected. A renamed file is refused.',
      'Files are stored privately under random names. There is no web address that leads straight to a file.',
      'A document can be opened only by you and by staff reviewing it. Anyone else is told it does not exist.',
      'If a document is rejected, you upload a replacement. The earlier version is kept on record.',
    ],
  },
  {
    title: 'Appointments',
    points: [
      'A time slot can be held by only one person. This is enforced by the database itself, even if two people click at the same instant.',
      'You can have up to 3 upcoming appointments and can change or cancel up to 12 hours before they start.',
    ],
  },
  {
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
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-semibold tracking-tight">Security and privacy</h1>
      <p className="mt-4 text-lg text-ink-soft">
        A plain-language summary of how SDAMS protects the information you give it.
      </p>

      <div className="mt-10 space-y-10">
        {SECTIONS.map((section) => (
          <section key={section.title} aria-labelledby={section.title.replace(/\s+/g, '-')}>
            <h2 id={section.title.replace(/\s+/g, '-')} className="text-2xl font-semibold">
              {section.title}
            </h2>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-ink-soft marker:text-brand-400">
              {section.points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <section className="mt-12 rounded-lg border border-accent-400/50 bg-accent-100/50 p-6">
        <h2 className="text-xl font-semibold">What this demonstration does not include</h2>
        <p className="mt-2 text-ink-soft">
          SDAMS is a portfolio project, and we would rather be clear about its limits. It does not
          scan uploaded files for malware, does not encrypt stored files, and does not send email
          or text messages. A real deployment would need all three, along with a formal data
          retention policy. All data here is fictional. Please do not enter real personal documents.
        </p>
      </section>
    </div>
  );
}