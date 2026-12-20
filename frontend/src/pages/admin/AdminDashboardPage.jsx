import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getStats } from '../../api/admin';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import Card from '../../components/ui/Card';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDayLabel } from '../../utils/format';

const loadStats = () => getStats();

const APPOINTMENT_LABELS = {
  BOOKED: 'Booked',
  CONFIRMED: 'Confirmed',
  COMPLETED: 'Completed',
  CANCELLED: 'Cancelled',
  NO_SHOW: 'Missed',
};
const DOCUMENT_LABELS = {
  PENDING: 'Pending review',
  APPROVED: 'Approved',
  REJECTED: 'Rejected',
  NEEDS_CORRECTION: 'Needs correction',
};

function Stat({ label, value, to }) {
  return (
    <Card>
      <dl>
        <dt className="text-sm text-ink-soft">{label}</dt>
        <dd className="mt-2 font-serif text-4xl font-semibold text-brand-950">
          {value}
        </dd>
      </dl>

      {to && (
        <Link
          to={to}
          className="mt-2 inline-block text-sm font-medium text-brand-800 underline underline-offset-4"
        >
          Open
        </Link>
      )}
    </Card>
  );
}

function Breakdown({ title, counts, labels }) {
  return (
    <Card>
      <h2 className="text-xl font-semibold">{title}</h2>
      <dl className="mt-4 space-y-2">
        {Object.entries(labels).map(([key, label]) => (
          <div key={key} className="flex justify-between text-sm">
            <dt className="text-ink-soft">{label}</dt>
            <dd className="font-medium text-ink">{counts[key] || 0}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

export default function AdminDashboardPage() {
  useDocumentTitle('Administration');
  const { user } = useAuth();
  const query = useApiQuery(loadStats);

  return (
    <>
      <PageHeader title={`Welcome, ${user.fullName.split(' ')[0]}`} description="How the system is doing." />

      <Loadable query={query}>
        {(stats) => {
          const upcomingTotal = stats.upcomingByDay.reduce((sum, d) => sum + d.count, 0);
          const people = Object.values(stats.activeUsersByRole).reduce((a, b) => a + b, 0);
          const chartData = stats.upcomingByDay.map((d) => ({ ...d, label: formatDayLabel(d.date) }));

          return (
            <div className="space-y-6">
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                <Stat label="Documents waiting for review" value={stats.pendingDocuments} to="/review/queue" />
                <Stat label="…of which unassigned" value={stats.unassignedPending} to="/review/queue" />
                <Stat label="Appointments in the next 14 days" value={upcomingTotal} to="/review/appointments" />
                <Stat label="Active accounts" value={people} to="/admin/users" />
              </div>

              <Card>
                <h2 className="text-xl font-semibold">Appointments over the next 14 days</h2>
                <div className="mt-4 h-64" aria-hidden="true">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -20 }} accessibilityLayer={false}>                      <CartesianGrid vertical={false} stroke="#e2e0d8" />
                      <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} angle={-35} textAnchor="end" height={60} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Appointments" fill="#365b85" radius={[3, 3, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <table className="sr-only">
                  <caption>Appointments per day for the next 14 days</caption>
                  <thead>
                    <tr>
                      <th scope="col">Day</th>
                      <th scope="col">Appointments</th>
                    </tr>
                  </thead>
                  <tbody>
                    {chartData.map((d) => (
                      <tr key={d.date}>
                        <td>{d.label}</td>
                        <td>{d.count}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </Card>

              <div className="grid gap-6 md:grid-cols-2">
                <Breakdown title="All appointments by status" counts={stats.appointmentsByStatus} labels={APPOINTMENT_LABELS} />
                <Breakdown title="Current documents by status" counts={stats.documentsByStatus} labels={DOCUMENT_LABELS} />
              </div>
            </div>
          );
        }}
      </Loadable>
    </>
  );
}