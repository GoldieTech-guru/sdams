import { CalendarDays, ClipboardCheck, Clock, Inbox, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { getStats } from '../../api/admin';
import DashboardHero from '../../components/DashboardHero';
import Loadable from '../../components/Loadable';
import StatCard from '../../components/StatCard';
import Card from '../../components/ui/Card';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDayLabel } from '../../utils/format';
import { HERO_BUTTON, HERO_BUTTON_OUTLINE } from '../../utils/theme';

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

function Breakdown({ title, counts, labels }) {
  const total = Object.keys(labels).reduce((sum, key) => sum + (counts[key] || 0), 0);

  return (
    <Card>
      <h2 className="text-xl font-semibold">{title}</h2>
      <dl className="mt-4 space-y-4">
        {Object.entries(labels).map(([key, label]) => {
          const value = counts[key] || 0;
          const percent = total ? Math.round((value / total) * 100) : 0;
          return (
            <div key={key} className="flex flex-wrap items-center justify-between text-sm">
              <dt className="text-ink-soft">{label}</dt>
              <dd className="font-medium text-ink">{value}</dd>
              <div aria-hidden="true" className="mt-1.5 h-1.5 w-full rounded-full bg-brand-100">
                <div className="h-1.5 rounded-full bg-brand-600" style={{ width: `${percent}%` }} />
              </div>
            </div>
          );
        })}
      </dl>
    </Card>
  );
}

function renderStats(stats) {
  const upcomingTotal = stats.upcomingByDay.reduce((sum, d) => sum + d.count, 0);
  const people = Object.values(stats.activeUsersByRole).reduce((a, b) => a + b, 0);
  const chartData = stats.upcomingByDay.map((d) => ({ ...d, label: formatDayLabel(d.date) }));

  return (
    <div className="space-y-6">
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard icon={Clock} tone="amber" label="Documents waiting for review" value={stats.pendingDocuments} to="/review/queue" />
        <StatCard icon={Inbox} tone="brand" label="…of which unassigned" value={stats.unassignedPending} to="/review/queue" />
        <StatCard icon={CalendarDays} tone="emerald" label="Appointments in the next 14 days" value={upcomingTotal} to="/review/appointments" />
        <StatCard icon={Users} tone="brand" label="Active accounts" value={people} to="/admin/users" />
      </dl>

      <Card>
        <h2 className="text-xl font-semibold">Appointments over the next 14 days</h2>
        <div className="mt-4 h-64" aria-hidden="true">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={chartData}
              margin={{ top: 8, right: 8, bottom: 0, left: -20 }}
              accessibilityLayer={false}
            >
              <CartesianGrid vertical={false} stroke="#e2e0d8" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} angle={-35} textAnchor="end" height={60} />
              <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
              <Tooltip />
              <Bar dataKey="count" name="Appointments" fill="#365b85" radius={[4, 4, 0, 0]} />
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
}

export default function AdminDashboardPage() {
  useDocumentTitle('Administration');
  const { user } = useAuth();
  const query = useApiQuery(loadStats);

  return (
    <>
      <DashboardHero title={`Welcome, ${user.fullName.split(' ')[0]}`} subtitle="How the system is doing.">
        <Link to="/review/queue" className={HERO_BUTTON}>
          <ClipboardCheck className="h-4 w-4" aria-hidden="true" />
          Open the review queue
        </Link>
        <Link to="/admin/users" className={HERO_BUTTON_OUTLINE}>
          <Users className="h-4 w-4" aria-hidden="true" />
          Manage users
        </Link>
      </DashboardHero>

      <Loadable query={query}>{renderStats}</Loadable>
    </>
  );
}