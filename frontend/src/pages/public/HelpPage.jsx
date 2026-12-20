import { Link } from 'react-router-dom';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const FAQ = [
  {
    q: 'How do I book an appointment?',
    a: 'Create an account and sign in. Choose an appointment type, then pick any open time. You can hold up to 3 upcoming appointments at once, and they cannot overlap.',
  },
  {
    q: 'Can I change or cancel an appointment?',
    a: 'Yes, up to 12 hours before it starts. Inside that window the appointment is locked and you will need to contact support. Rescheduling keeps the same appointment type.',
  },
  {
    q: 'What files can I upload?',
    a: 'PDF, JPEG, and PNG files up to 5 MB each. The file contents are checked, so renaming another kind of file will not work.',
  },
  {
    q: 'What happens after I upload a document?',
    a: 'It shows as Pending review until an officer looks at it. They will approve it, reject it, or ask for a correction. If they reject it or ask for a correction, they must tell you why.',
  },
  {
    q: 'My document was rejected. What now?',
    a: "Read the reviewer's note, then upload a corrected file as a replacement. Your earlier version stays on record, and the new one goes back into the review queue.",
  },
  {
    q: 'Which time zone are times shown in?',
    a: 'Lagos time (West Africa Time) everywhere in the app.',
  },
  {
    q: 'I work for the organisation. Where do I sign in?',
    a: (
      <>
        Verification officers and administrators sign in on the{' '}
        <Link to="/staff" className="font-medium text-brand-800 underline underline-offset-4">
          staff sign-in page
        </Link>
        . Your account is created for you by an administrator.
      </>
    ),
  },
];

export default function HelpPage() {
  useDocumentTitle('Help');

  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <h1 className="text-4xl font-semibold tracking-tight">Help</h1>
      <p className="mt-4 text-lg text-ink-soft">Answers to common questions.</p>

      <div className="mt-10 divide-y divide-line rounded-xl border border-line bg-white shadow-sm shadow-brand-900/5">
        {FAQ.map((item) => (
          <details key={item.q} className="group p-5">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium text-ink">
              {item.q}
              <span aria-hidden="true" className="text-xl text-brand-600 transition-transform group-open:rotate-45">
                +
              </span>
            </summary>
            <div className="mt-3 text-ink-soft">{item.a}</div>
          </details>
        ))}
      </div>

      <p className="mt-8 text-ink-soft">
        Ready to begin?{' '}
        <Link to="/register" className="font-medium text-brand-800 underline underline-offset-4">
          Create an account
        </Link>
        .
      </p>
    </div>
  );
}