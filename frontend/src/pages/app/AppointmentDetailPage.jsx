import { useCallback, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { getAppointment } from '../../api/appointments';
import { listDocuments } from '../../api/documents';
import CancelForm from '../../components/appointments/CancelForm';
import RescheduleForm from '../../components/appointments/RescheduleForm';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import StatusBadge from '../../components/StatusBadge';
import Timeline from '../../components/Timeline';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import Card from '../../components/ui/Card';
import Modal from '../../components/ui/Modal';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDateTime } from '../../utils/format';
import { CATEGORY_LABELS, HISTORY_LABELS } from '../../utils/labels';
import { ROLE_LABEL } from '../../utils/roles';

const ACTIVE = ['BOOKED', 'CONFIRMED'];

function LinkedDocuments({ appointmentId }) {
  const loader = useCallback(() => listDocuments({ appointmentId, pageSize: 20 }), [appointmentId]);
  const query = useApiQuery(loader);

  return (
    <Card>
      <h2 className="text-xl font-semibold">Documents for this appointment</h2>
      <Loadable query={query}>
        {({ documents }) =>
          documents.length === 0 ? (
            <p className="mt-3 text-ink-soft">
              No documents are linked to this appointment.{' '}
              <Link to="/app/documents" className="font-medium text-brand-800 underline underline-offset-4">
                Upload a document
              </Link>
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {documents.map((d) => (
                <li key={d.id} className="flex items-center justify-between gap-3 py-3">
                  <Link to={`/app/documents/${d.id}`} className="font-medium text-brand-800 underline underline-offset-4">
                    {CATEGORY_LABELS[d.category]}
                  </Link>
                  <StatusBadge status={d.status} />
                </li>
              ))}
            </ul>
          )
        }
      </Loadable>
    </Card>
  );
}

function Details({ appointment, justBooked, reload }) {
  const [dialog, setDialog] = useState(null);
  const active = ACTIVE.includes(appointment.status);

  function done() {
    setDialog(null);
    reload();
  }

  const history = appointment.history.map((h) => ({
    id: h.id,
    title: `${HISTORY_LABELS[h.action] || h.action}${h.action === 'STATUS_CHANGED' ? `: ${h.toStatus.toLowerCase().replace('_', ' ')}` : ''}`,
    detail: h.note,
    meta: `${formatDateTime(h.createdAt)}${h.actorRole ? ` · ${ROLE_LABEL[h.actorRole]}` : ''}`,
  }));

  return (
    <>
      <PageHeader
        title={appointment.slot.appointmentType.title}
        description={formatDateTime(appointment.slot.startsAt)}
        actions={<StatusBadge status={appointment.status} />}
      />

      {justBooked && (
        <Alert variant="success" title="Your appointment is booked" className="mb-6">
          We have sent a confirmation to your notifications.
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="text-xl font-semibold">Details</h2>
            <dl className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <dt className="text-sm text-ink-soft">Starts</dt>
                <dd className="font-medium">{formatDateTime(appointment.slot.startsAt)}</dd>
              </div>
              <div>
                <dt className="text-sm text-ink-soft">Length</dt>
                <dd className="font-medium">{appointment.slot.appointmentType.durationMinutes} minutes</dd>
              </div>
              {appointment.notes && (
                <div className="sm:col-span-2">
                  <dt className="text-sm text-ink-soft">Your notes</dt>
                  <dd>{appointment.notes}</dd>
                </div>
              )}
              {appointment.cancellationReason && (
                <div className="sm:col-span-2">
                  <dt className="text-sm text-ink-soft">Cancellation reason</dt>
                  <dd>{appointment.cancellationReason}</dd>
                </div>
              )}
            </dl>

            {active && (
              <div className="mt-6 border-t border-line pt-5">
                <div className="flex flex-wrap gap-3">
                  <Button variant="secondary" onClick={() => setDialog('reschedule')}>
                    Reschedule
                  </Button>
                  <Button variant="secondary" onClick={() => setDialog('cancel')}>
                    Cancel appointment
                  </Button>
                </div>
                <p className="mt-3 text-sm text-ink-faint">
                  You can change or cancel until 12 hours before the start.
                </p>
              </div>
            )}
          </Card>

          <LinkedDocuments appointmentId={appointment.id} />
        </div>

        <Card>
          <h2 className="mb-5 text-xl font-semibold">History</h2>
          <Timeline items={history} />
        </Card>
      </div>

      <Modal open={dialog === 'reschedule'} onClose={() => setDialog(null)} title="Reschedule appointment">
        <RescheduleForm appointment={appointment} onCancel={() => setDialog(null)} onDone={done} />
      </Modal>
      <Modal open={dialog === 'cancel'} onClose={() => setDialog(null)} title="Cancel appointment">
        <CancelForm appointment={appointment} onCancel={() => setDialog(null)} onDone={done} />
      </Modal>
    </>
  );
}

export default function AppointmentDetailPage() {
  useDocumentTitle('Appointment');
  const { id } = useParams();
  const location = useLocation();
  const loader = useCallback(() => getAppointment(id), [id]);
  const query = useApiQuery(loader);

  return (
    <>
      <Link to="/app/appointments" className="mb-4 inline-block text-sm font-medium text-brand-800 underline underline-offset-4">
        ← All appointments
      </Link>
      <Loadable query={query}>
        {(appointment) => (
          <Details appointment={appointment} justBooked={Boolean(location.state?.booked)} reload={query.reload} />
        )}
      </Loadable>
    </>
  );
}