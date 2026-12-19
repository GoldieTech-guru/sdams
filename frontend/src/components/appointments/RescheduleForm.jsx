import { useCallback, useState } from 'react';
import { rescheduleAppointment } from '../../api/appointments';
import { listSlots } from '../../api/slots';
import Loadable from '../Loadable';
import SlotPicker from '../SlotPicker';
import Alert from '../ui/Alert';
import Button from '../ui/Button';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';

export default function RescheduleForm({ appointment, onCancel, onDone }) {
  const typeId = appointment.slot.appointmentType.id;
  const loader = useCallback(() => listSlots({ appointmentTypeId: typeId }), [typeId]);
  const slots = useApiQuery(loader);
  const [slotId, setSlotId] = useState('');
  const action = useAsyncAction();

  async function submit() {
    const outcome = await action.run(() => rescheduleAppointment(appointment.id, slotId));
    if (outcome.ok) onDone();
    else if (['SLOT_TAKEN', 'SLOT_UNAVAILABLE', 'SLOT_TOO_SOON'].includes(outcome.error.code)) {
      setSlotId('');
      slots.reload();
    }
  }

  return (
    <div>
      <p className="mb-4 text-sm text-ink-soft">
        Choose a new time for your {appointment.slot.appointmentType.title}.
      </p>
      {action.error && (
        <Alert variant="error" className="mb-4">
          {action.error.message}
        </Alert>
      )}
      <div className="max-h-80 overflow-y-auto pr-1">
        <Loadable query={slots}>{(data) => <SlotPicker slots={data} value={slotId} onChange={setSlotId} />}</Loadable>
      </div>
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel}>
          Keep current time
        </Button>
        <Button onClick={submit} disabled={!slotId} loading={action.loading}>
          Move appointment
        </Button>
      </div>
    </div>
  );
}