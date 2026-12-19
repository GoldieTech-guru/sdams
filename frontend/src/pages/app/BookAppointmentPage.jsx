import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { bookAppointment } from '../../api/appointments';
import { listTypes } from '../../api/appointmentTypes';
import { listSlots } from '../../api/slots';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import SlotPicker from '../../components/SlotPicker';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import PageLoader from '../../components/ui/PageLoader';
import Textarea from '../../components/ui/Textarea';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDateTime } from '../../utils/format';

const loadTypes = () => listTypes();
const GONE_CODES = ['SLOT_TAKEN', 'SLOT_UNAVAILABLE', 'SLOT_TOO_SOON'];

export default function BookAppointmentPage() {
  useDocumentTitle('Book an appointment');
  const navigate = useNavigate();
  const types = useApiQuery(loadTypes);
  const [typeId, setTypeId] = useState('');
  const [slotId, setSlotId] = useState('');
  const [notes, setNotes] = useState('');
  const booking = useAsyncAction();

  // Tagging the result with its type stops a previous type's slots from ever being shown.
  const loadSlots = useCallback(
    async () => ({ typeId, slots: typeId ? await listSlots({ appointmentTypeId: typeId }) : [] }),
    [typeId],
  );
  const slots = useApiQuery(loadSlots);
  const slotsReady = typeId && slots.data && slots.data.typeId === typeId;

  const selectedType = types.data?.find((t) => t.id === typeId);
  const selectedSlot = slotsReady ? slots.data.slots.find((s) => s.id === slotId) : null;

  function chooseType(id) {
    setTypeId(id);
    setSlotId('');
    booking.reset();
  }
  function chooseSlot(id) {
    setSlotId(id);
    booking.reset();
  }
  
  async function handleBook() {
    const outcome = await booking.run(() => bookAppointment({ slotId, notes: notes.trim() }));
    if (outcome.ok) {
      navigate(`/app/appointments/${outcome.result.id}`, { state: { booked: true } });
    } else if (GONE_CODES.includes(outcome.error.code)) {
      setSlotId('');
      slots.reload();
    }
  }

  return (
    <>
      <PageHeader
        title="Book an appointment"
        description="You can hold up to 3 upcoming appointments. Times must be at least 1 hour away."
      />

      <div className="max-w-3xl space-y-10">
        {booking.error && (
          <Alert variant="error" title="We couldn't book that time">
            {booking.error.message}
          </Alert>
        )}        <section aria-labelledby="step-type">
          <h2 id="step-type" className="text-xl font-semibold">
            1. Choose the type of appointment
          </h2>
          <div className="mt-4">
            <Loadable query={types}>
              {(list) =>
                list.length === 0 ? (
                  <p className="text-ink-soft">No appointment types are available right now.</p>
                ) : (
                  <fieldset className="grid gap-3 sm:grid-cols-2">
                    <legend className="sr-only">Appointment type</legend>
                    {list.map((type) => (
                      <label
                        key={type.id}
                        className="flex cursor-pointer gap-3 rounded-lg border border-line bg-white p-4 has-checked:border-brand-700 has-checked:bg-brand-50 has-focus-visible:outline-2 has-focus-visible:outline-brand-600"
                      >
                        <input
                          type="radio"
                          name="appointment-type"
                          value={type.id}
                          checked={typeId === type.id}
                          onChange={() => chooseType(type.id)}
                          className="mt-1"
                        />
                        <span>
                          <span className="block font-medium text-ink">{type.title}</span>
                          <span className="block text-sm text-ink-soft">{type.durationMinutes} minutes</span>
                          <span className="mt-1 block text-sm text-ink-soft">{type.description}</span>
                        </span>
                      </label>
                    ))}
                  </fieldset>
                )
              }
            </Loadable>
          </div>
        </section>

        {typeId && (
          <section aria-labelledby="step-time">
            <h2 id="step-time" className="text-xl font-semibold">
              2. Pick a time (Lagos time)
            </h2>
            <div className="mt-4">
              {slotsReady ? (
                <Loadable query={slots}>
                  {({ slots: list }) => <SlotPicker slots={list} value={slotId} onChange={chooseSlot} />}                </Loadable>
              ) : (
                <PageLoader label="Finding open times…" />
              )}
            </div>
          </section>
        )}

        {selectedSlot && (
          <section aria-labelledby="step-confirm">
            <h2 id="step-confirm" className="text-xl font-semibold">
              3. Confirm
            </h2>
            <div className="mt-4 space-y-4">
              <Alert variant="info" title={selectedType?.title}>
                {formatDateTime(selectedSlot.startsAt)}
              </Alert>
              <Textarea
                label="Anything we should know? (optional)"
                maxLength={500}
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />

              <Button size="lg" onClick={handleBook} loading={booking.loading}>
                Book this appointment
              </Button>
            </div>
          </section>
        )}
      </div>
    </>
  );
}