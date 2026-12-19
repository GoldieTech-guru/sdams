import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { listAppointments } from '../../api/appointments';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';
import LinkButton from '../../components/ui/LinkButton';
import Pagination from '../../components/ui/Pagination';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDateTime } from '../../utils/format';

const PAGE_SIZE = 10;
const VIEWS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'all', label: 'All appointments' },
];

export default function AppointmentsPage() {
  useDocumentTitle('My appointments');
  const [view, setView] = useState('upcoming');
  const [page, setPage] = useState(1);

  const loader = useCallback(
    () =>
      listAppointments(
        view === 'upcoming'
          ? { active: true, upcoming: true, page, pageSize: PAGE_SIZE }
          : { order: 'desc', page, pageSize: PAGE_SIZE },
      ),
    [view, page],
  );
  const query = useApiQuery(loader);

  function changeView(id) {
    setView(id);
    setPage(1);
  }

  return (
    <>
      <PageHeader
        title="My appointments"
        description="Book a time, and change or cancel it up to 12 hours beforehand."
        actions={<LinkButton to="/app/appointments/new">Book an appointment</LinkButton>}
      />

      <div role="group" aria-label="Show" className="mb-5 flex gap-2">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            aria-pressed={view === v.id}
            onClick={() => changeView(v.id)}
            className={`rounded-md px-4 py-2 text-sm font-medium ${
              view === v.id ? 'bg-brand-800 text-white' : 'border border-line bg-white text-ink hover:bg-brand-50'
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      <Loadable query={query}>
        {({ appointments, meta }) =>
          appointments.length === 0 ? (
            <EmptyState title={view === 'upcoming' ? 'No upcoming appointments' : 'No appointments yet'}>
              <Link to="/app/appointments/new" className="font-medium text-brand-800 underline underline-offset-4">
                Book your first appointment
              </Link>
            </EmptyState>
          ) : (
            <>
              <ul className="space-y-3">
                {appointments.map((a) => (
                  <li key={a.id}>
                    <Link
                      to={`/app/appointments/${a.id}`}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line bg-white p-4 hover:border-brand-300"
                    >
                      <div>
                        <p className="font-medium text-ink">{a.slot.appointmentType.title}</p>
                        <p className="text-sm text-ink-soft">{formatDateTime(a.slot.startsAt)}</p>
                      </div>
                      <StatusBadge status={a.status} />
                    </Link>
                  </li>
                ))}
              </ul>
              <Pagination meta={meta} onPage={setPage} />
            </>
          )
        }
      </Loadable>
    </>
  );
}