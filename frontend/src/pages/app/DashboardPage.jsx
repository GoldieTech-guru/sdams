import { listAppointments } from '../../api/appointments';
import { listDocuments } from '../../api/documents';
import { getQueue } from '../../api/reviews';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import Card from '../../components/ui/Card';
import LinkButton from '../../components/ui/LinkButton';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDateTime } from '../../utils/format';
import { isStaffRole } from '../../utils/roles';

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

function Stat({ label, value }) {
  return (
    <Card>
      <dt className="text-sm text-ink-soft">{label}</dt>
      <dd className="mt-2 font-serif text-4xl font-semibold text-brand-950">{value}</dd>
    </Card>
  );
}

function ApplicantSummary() {
  const query = useApiQuery(loadApplicantSummary);

  return (
    <Loadable query={query}>
      {({ upcoming, documents }) => {
        const counts = documents.reduce((acc, doc) => {
          acc[doc.status] = (acc[doc.status] || 0) + 1;
          return acc;
        }, {});
        const needsAttention = (counts.REJECTED || 0) + (counts.NEEDS_CORRECTION || 0);

        return (
          <>
            <div className="mb-6 flex flex-wrap gap-3">
              <LinkButton to="/app/appointments/new">Book an appointment</LinkButton>
              <LinkButton to="/app/documents" variant="secondary">
                Upload a document
              </LinkButton>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <h2 className="text-xl font-semibold">Upcoming appointments</h2>
                {upcoming.length === 0 ? (
                  <p className="mt-4 text-ink-soft">You have no upcoming appointments.</p>
                ) : (
                  <ul className="mt-4 divide-y divide-line">
                    {upcoming.map((a) => (
                      <li key={a.id} className="flex items-start justify-between gap-4 py-3">
                        <div>
                          <p className="font-medium text-ink">{a.slot.appointmentType.title}</p>
                          <p className="text-sm text-ink-soft">{formatDateTime(a.slot.startsAt)}</p>
                        </div>
                        <StatusBadge status={a.status} />
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card>
                <h2 className="text-xl font-semibold">Your documents</h2>
                {documents.length === 0 ? (
                  <p className="mt-4 text-ink-soft">You haven't uploaded any documents yet.</p>
                ) : (
                  <dl className="mt-4 grid grid-cols-3 gap-4">
                    <div>
                      <dt className="text-sm text-ink-soft">Pending review</dt>
                      <dd className="mt-1 font-serif text-3xl font-semibold">{counts.PENDING || 0}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-ink-soft">Approved</dt>
                      <dd className="mt-1 font-serif text-3xl font-semibold">{counts.APPROVED || 0}</dd>
                    </div>
                    <div>
                      <dt className="text-sm text-ink-soft">Needs attention</dt>
                      <dd className="mt-1 font-serif text-3xl font-semibold">{needsAttention}</dd>
                    </div>
                  </dl>
                )}
              </Card>
            </div>
          </>
        );
      }}
    </Loadable>
  );
}

function StaffSummary() {
  const query = useApiQuery(loadStaffSummary);

  return (
    <Loadable query={query}>
      {({ mine, unassigned, toConfirm }) => (
        <>
          <div className="mb-6 flex flex-wrap gap-3">
            <LinkButton to="/review/queue">Open the review queue</LinkButton>
            <LinkButton to="/review/appointments" variant="secondary">
              Appointments
            </LinkButton>
          </div>
          <dl className="grid gap-6 sm:grid-cols-3">
            <Stat label="Documents assigned to you" value={mine} />
            <Stat label="Unassigned documents" value={unassigned} />
            <Stat label="Appointments to confirm" value={toConfirm} />
          </dl>
        </>
      )}
    </Loadable>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  useDocumentTitle('Dashboard');

  return (
    <>
      <PageHeader
        title={`Welcome, ${user.fullName.split(' ')[0]}`}
        description={
          isStaffRole(user.role) ? 'Here is the work waiting for you.' : 'Your appointments and documents at a glance.'
        }
      />
      {isStaffRole(user.role) ? <StaffSummary /> : <ApplicantSummary />}
    </>
  );
}