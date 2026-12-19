import { useCallback, useState } from 'react';
import { changeAppointmentStatus, listAppointments } from '../../api/appointments';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import Pagination from '../../components/ui/Pagination';
import Select from '../../components/ui/Select';
import { Table, Td, Th, Thead, Tr } from '../../components/ui/Table';
import Textarea from '../../components/ui/Textarea';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDateTime } from '../../utils/format';

const PAGE_SIZE = 10;

const ACTIONS = {
  BOOKED: [
    { status: 'CONFIRMED', label: 'Confirm' },
    { status: 'CANCELLED', label: 'Cancel' },
  ],
  CONFIRMED: [
    { status: 'COMPLETED', label: 'Mark completed' },
    { status: 'NO_SHOW', label: 'Mark missed' },
    { status: 'CANCELLED', label: 'Cancel' },
  ],
};

const VIEW_OPTIONS = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
];
const STATUS_OPTIONS = [
  { value: 'BOOKED', label: 'Booked' },
  { value: 'CONFIRMED', label: 'Confirmed' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'NO_SHOW', label: 'Missed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

function StatusChangeForm({ target, onCancel, onDone }) {
  const [note, setNote] = useState('');
  const action = useAsyncAction();
  const cancelling = target.action.status === 'CANCELLED';
  const missingReason = cancelling && note.trim().length === 0;

  async function submit() {
    const outcome = await action.run(() =>
      changeAppointmentStatus(target.appointment.id, { status: target.action.status, note: note.trim() }),
    );
    if (outcome.ok) onDone(target.action.label);
  }

  return (
    <div>
      <p className="text-ink-soft">
        {target.appointment.applicant.fullName} · {target.appointment.slot.appointmentType.title} ·{' '}
        {formatDateTime(target.appointment.slot.startsAt)}
      </p>
      {action.error && (
        <Alert variant="error" className="mt-4">
          {action.error.message}
        </Alert>
      )}
      <Textarea
        label={cancelling ? 'Reason (shown to the applicant)' : 'Note (optional)'}
        className="mt-4"
        maxLength={500}
        value={note}
        onChange={(event) => setNote(event.target.value)}
      />
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel}>
          Go back
        </Button>
        <Button variant={cancelling ? 'danger' : 'primary'} onClick={submit} disabled={missingReason} loading={action.loading}>
          {target.action.label}
        </Button>
      </div>
    </div>
  );
}

export default function StaffAppointmentsPage() {
  useDocumentTitle('Appointments');
  const [view, setView] = useState('upcoming');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState(null);
  const [done, setDone] = useState(null);

  const loader = useCallback(
    () => listAppointments({ upcoming: view === 'upcoming', status: status || undefined, page, pageSize: PAGE_SIZE }),
    [view, status, page],
  );
  const query = useApiQuery(loader);

  return (
    <>
      <PageHeader title="Appointments" description="Confirm bookings and record what happened." />

      <div className="mb-5 grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
        <Select
          label="Show"
          options={VIEW_OPTIONS}
          value={view}
          onChange={(event) => {
            setView(event.target.value);
            setPage(1);
          }}
        />
        <Select
          label="Status"
          placeholder="Any status"
          options={STATUS_OPTIONS}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        />
      </div>

      {done && (
        <Alert variant="success" className="mb-4">
          Done: {done}.
        </Alert>
      )}

      <Loadable query={query}>
        {({ appointments, meta }) =>
          appointments.length === 0 ? (
            <EmptyState title="No appointments match" />
          ) : (
            <>
              <Table caption="Appointments">
                <Thead>
                  <tr>
                    <Th>Applicant</Th>
                    <Th>Appointment</Th>
                    <Th>When</Th>
                    <Th>Status</Th>
                    <Th>
                      <span className="sr-only">Actions</span>
                    </Th>
                  </tr>
                </Thead>
                <tbody>
                  {appointments.map((a) => (
                    <Tr key={a.id}>
                      <Td>
                        <p className="font-medium text-ink">{a.applicant.fullName}</p>
                        <p className="text-ink-faint">{a.applicant.email}</p>
                      </Td>
                      <Td>{a.slot.appointmentType.title}</Td>
                      <Td>{formatDateTime(a.slot.startsAt)}</Td>
                      <Td>
                        <StatusBadge status={a.status} />
                      </Td>
                      <Td>
                        <div className="flex flex-wrap gap-2">
                          {(ACTIONS[a.status] || []).map((action) => (
                            <Button
                              key={action.status}
                              size="sm"
                              variant={action.status === 'CANCELLED' ? 'ghost' : 'secondary'}
                              onClick={() => {
                                setDone(null);
                                setTarget({ appointment: a, action });
                              }}
                            >
                              {action.label}
                            </Button>
                          ))}
                        </div>
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              <Pagination meta={meta} onPage={setPage} />
            </>
          )
        }
      </Loadable>

      <Modal open={Boolean(target)} onClose={() => setTarget(null)} title={target ? target.action.label : ''}>
        {target && (
          <StatusChangeForm
            target={target}
            onCancel={() => setTarget(null)}
            onDone={(label) => {
              setTarget(null);
              setDone(label);
              query.reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}