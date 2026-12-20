import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Inbox,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { listAppointments } from '../../api/appointments';
import { listDocuments } from '../../api/documents';
import { getQueue } from '../../api/reviews';
import DashboardHero from '../../components/DashboardHero';
import Loadable from '../../components/Loadable';
import StatCard from '../../components/StatCard';
import StatusBadge from '../../components/StatusBadge';
import Card from '../../components/ui/Card';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDateTime } from '../../utils/format';
import { isStaffRole } from '../../utils/roles';
import { HERO_BUTTON, HERO_BUTTON_OUTLINE } from '../../utils/theme';

// Loaders live outside the components so their identity never changes between renders.
async function loadApplicantSummary() {
  const [appointments, documents] = await Promise.all([
    listAppointments({ active: true, upcoming: true, pageSize: 3 }),
    listDocuments({ pageSize: 50 }),
  ]);
  return { upcoming: appointments.appointments, documents: documents.documents };
}

async function loadStaffSummary() {
  const [mine, unassigned, toConfirm] = await Promise.all([
    getQueue({ assigned: 'me', pageSize: 1 }),
    getQueue({ assigned: 'unassigned', pageSize: 1 }),
    listAppointments({ status: 'BOOKED', upcoming: true, pageSize: 1 }),
  ]);
  return { mine: mine.meta.total, unassigned: unassigned.meta.total, toConfirm: toConfirm.meta.total };
}

function renderApplicantSummary({ upcoming, documents }) {
  const counts = documents.reduce((acc, doc) => {
    acc[doc.status] = (acc[doc.status] || 0) + 1;
    return acc;
  }, {});
  const needsAttention = (counts.REJECTED || 0) + (counts.NEEDS_CORRECTION || 0);

  return (
    <div className="space-y-6">
      <dl className="grid gap-4 sm:grid-cols-3">
        <StatCard icon={Clock} tone="amber" label="Documents pending review" value={counts.PENDING || 0} />
        <StatCard icon={CheckCircle2} tone="emerald" label="Documents approved" value={counts.APPROVED || 0} />
        <StatCard icon={AlertTriangle} tone="orange" label="Need your attention" value={needsAttention} />
      </dl>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Upcoming appointments</h2>
          <Link to="/app/appointments" className="text-sm font-medium text-brand-800 underline underline-offset-4">
            View all
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <p className="mt-4 text-ink-soft">
            You have no upcoming appointments.{' '}
            <Link to="/app/appointments/new" className="font-medium text-brand-800 underline underline-offset-4">
              Book one now
            </Link>
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-line">
            {upcoming.map((a) => (
              <li key={a.id}>
                <Link
                  to={`/app/appointments/${a.id}`}
                  className="flex items-start justify-between gap-4 rounded py-3 hover:bg-brand-50"
                >
                  <span>
                    <span className="block font-medium text-ink">{a.slot.appointmentType.title}</span>
                    <span className="block text-sm text-ink-soft">{formatDateTime(a.slot.startsAt)}</span>
                  </span>
                  <StatusBadge status={a.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function renderStaffSummary({ mine, unassigned, toConfirm }) {
  return (
    <dl className="grid gap-4 sm:grid-cols-3">
      <StatCard icon={ClipboardCheck} tone="brand" label="Documents assigned to you" value={mine} to="/review/queue" linkLabel="Open queue" />
      <StatCard icon={Inbox} tone="amber" label="Unassigned documents" value={unassigned} to="/review/queue" linkLabel="Open queue" />
      <StatCard icon={CalendarDays} tone="emerald" label="Appointments to confirm" value={toConfirm} to="/review/appointments" linkLabel="Open appointments" />
    </dl>
  );
}

function ApplicantSummary() {
  const query = useApiQuery(loadApplicantSummary);
  return <Loadable query={query}>{renderApplicantSummary}</Loadable>;
}

function StaffSummary() {
  const query = useApiQuery(loadStaffSummary);
  return <Loadable query={query}>{renderStaffSummary}</Loadable>;
}

export default function DashboardPage() {
  const { user } = useAuth();
  useDocumentTitle('Dashboard');
  const staff = isStaffRole(user.role);

  return (
    <>
      <DashboardHero
        title={`Welcome, ${user.fullName.split(' ')[0]}`}
        subtitle={staff ? 'Here is the work waiting for you.' : 'Your appointments and documents at a glance.'}
      >
        {staff ? (
          <>
            <Link to="/review/queue" className={HERO_BUTTON}>
              <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
              Open the review queue
            </Link>
            <Link to="/review/appointments" className={HERO_BUTTON_OUTLINE}>
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Appointments
            </Link>
          </>
        ) : (
          <>
            <Link to="/app/appointments/new" className={HERO_BUTTON}>
              <CalendarDays className="h-4 w-4" aria-hidden="true" />
              Book an appointment
            </Link>
            <Link to="/app/documents" className={HERO_BUTTON_OUTLINE}>
              <FileText className="h-4 w-4" aria-hidden="true" />
              Upload a document
            </Link>
          </>
        )}
      </DashboardHero>

      {staff ? <StaffSummary /> : <ApplicantSummary />}
    </>
  );
}