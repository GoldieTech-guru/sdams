import { useState } from 'react';
import { cancelAppointment } from '../../api/appointments';
import Alert from '../ui/Alert';
import Button from '../ui/Button';
import Textarea from '../ui/Textarea';
import { useAsyncAction } from '../../hooks/useAsyncAction';

export default function CancelForm({ appointment, onCancel, onDone }) {
  const [reason, setReason] = useState('');
  const action = useAsyncAction();

  async function submit() {
    const outcome = await action.run(() => cancelAppointment(appointment.id, reason.trim()));
    if (outcome.ok) onDone();
  }

  return (
    <div>
      <p className="text-sm text-ink-soft">
        Your {appointment.slot.appointmentType.title} will be cancelled and the time given to someone
        else. This can't be undone.
      </p>
      {action.error && (
        <Alert variant="error" className="mt-4">
          {action.error.message}
        </Alert>
      )}
      <Textarea
        label="Reason (optional)"
        className="mt-4"
        maxLength={500}
        value={reason}
        onChange={(event) => setReason(event.target.value)}
      />
      <div className="mt-6 flex justify-end gap-3">
        <Button variant="secondary" onClick={onCancel}>
          Keep appointment
        </Button>
        <Button variant="danger" onClick={submit} loading={action.loading}>
          Cancel appointment
        </Button>
      </div>
    </div>
  );
}