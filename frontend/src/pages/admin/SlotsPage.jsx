import { useCallback, useState } from 'react';
import { useForm } from 'react-hook-form';
import { listTypes } from '../../api/appointmentTypes';
import { applyFieldErrors } from '../../api/errors';
import { createSlot, generateSlots, listSlots, setSlotOpen } from '../../api/slots';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import Select from '../../components/ui/Select';
import { Table, Td, Th, Thead, Tr } from '../../components/ui/Table';
import TextField from '../../components/ui/TextField';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { addDays, formatDate, formatTime, lagosToIso, todayKey } from '../../utils/format';

const loadTypes = () => listTypes();
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function slotState(slot) {
  if (!slot.isOpen) return 'Closed';
  return slot.isBooked ? 'Booked' : 'Open';
}

function AddSlotForm({ types, onCancel, onDone }) {
  const action = useAsyncAction();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: { appointmentTypeId: '', date: '', time: '09:00' } });

  async function onSubmit(values) {
    const outcome = await action.run(() =>
      createSlot({ appointmentTypeId: values.appointmentTypeId, startsAt: lagosToIso(values.date, values.time) }),
    );
    if (outcome.ok) onDone();
    else applyFieldErrors(outcome.error, setError, ['appointmentTypeId', 'startsAt']);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {action.error && <Alert variant="error">{action.error.message}</Alert>}
      <Select
        label="Appointment type"
        placeholder="Choose a type…"
        options={types.map((t) => ({ value: t.id, label: `${t.title} (${t.durationMinutes} min)` }))}
        error={errors.appointmentTypeId?.message}
        {...register('appointmentTypeId', { required: 'Choose a type.' })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="Date" type="date" error={errors.date?.message} {...register('date', { required: 'Choose a date.' })} />
        <TextField label="Start time (Lagos)" type="time" error={errors.time?.message} {...register('time', { required: 'Choose a time.' })} />
      </div>
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={action.loading}>
          Add slot
        </Button>
      </div>
    </form>
  );
}

function GenerateForm({ types, onCancel, onDone }) {
  const action = useAsyncAction();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: { appointmentTypeId: '', fromDate: '', toDate: '', times: '09:00, 10:00, 11:00', weekdaysOnly: true },
  });

  async function onSubmit(values) {
    const times = values.times.split(/[\s,]+/).filter(Boolean);
    const invalid = times.find((t) => !TIME_PATTERN.test(t));
    if (times.length === 0 || invalid) {
      setError('times', { message: invalid ? `"${invalid}" is not a valid time. Use HH:MM, like 09:30.` : 'Enter at least one time.' });
      return;
    }
    const outcome = await action.run(() => generateSlots({ ...values, times }));
    if (outcome.ok) onDone(outcome.result);
    else applyFieldErrors(outcome.error, setError, ['appointmentTypeId', 'fromDate', 'toDate', 'times']);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {action.error && <Alert variant="error">{action.error.message}</Alert>}
      <Select
        label="Appointment type"
        placeholder="Choose a type…"
        options={types.map((t) => ({ value: t.id, label: `${t.title} (${t.durationMinutes} min)` }))}
        error={errors.appointmentTypeId?.message}
        {...register('appointmentTypeId', { required: 'Choose a type.' })}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField label="From" type="date" error={errors.fromDate?.message} {...register('fromDate', { required: 'Choose a start date.' })} />
        <TextField label="To" type="date" error={errors.toDate?.message} {...register('toDate', { required: 'Choose an end date.' })} />
      </div>
      <TextField
        label="Start times (Lagos), separated by commas"
        hint="For example: 09:00, 10:30, 14:00. Up to 60 days at a time."
        error={errors.times?.message}
        {...register('times')}
      />
      <label className="flex items-center gap-2 text-sm text-ink">
        <input type="checkbox" {...register('weekdaysOnly')} />
        Weekdays only
      </label>
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={action.loading}>
          Generate slots
        </Button>
      </div>
    </form>
  );
}

export default function SlotsPage() {
  useDocumentTitle('Slots');
  const types = useApiQuery(loadTypes);
  const [typeId, setTypeId] = useState('');
  const [fromDate, setFromDate] = useState(() => todayKey());
  const [toDate, setToDate] = useState(() => addDays(todayKey(), 14));
  const [dialog, setDialog] = useState(null);
  const [message, setMessage] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const toggle = useAsyncAction();

  const loader = useCallback(
    () =>
      listSlots({
        appointmentTypeId: typeId || undefined,
        from: lagosToIso(fromDate, '00:00'),
        to: lagosToIso(addDays(toDate, 1), '00:00'),
      }),
    [typeId, fromDate, toDate],
  );
  const query = useApiQuery(loader);
  const typeList = types.data || [];

  async function toggleOpen(slot) {
    setBusyId(slot.id);
    const outcome = await toggle.run(() => setSlotOpen(slot.id, !slot.isOpen));
    setBusyId(null);
    if (outcome.ok) query.reload();
  }

  return (
    <>
      <PageHeader
        title="Slots"
        description="The times people can book. A closed slot can't be booked; a booked slot must be cancelled before it can be closed."
        actions={
          <>
            <Button variant="secondary" onClick={() => setDialog('add')}>
              Add one slot
            </Button>
            <Button onClick={() => setDialog('generate')}>Generate slots</Button>
          </>
        }
      />

      {message && (
        <Alert variant="success" className="mb-5">
          {message}
        </Alert>
      )}
      {toggle.error && (
        <Alert variant="error" className="mb-5">
          {toggle.error.message}
        </Alert>
      )}

      <div className="mb-5 grid gap-4 sm:grid-cols-3">
        <Select
          label="Type"
          placeholder="All types"
          options={typeList.map((t) => ({ value: t.id, label: t.title }))}
          value={typeId}
          onChange={(event) => setTypeId(event.target.value)}
        />
        <TextField label="From" type="date" value={fromDate} onChange={(event) => event.target.value && setFromDate(event.target.value)} />
        <TextField label="To" type="date" value={toDate} onChange={(event) => event.target.value && setToDate(event.target.value)} />
      </div>

      <Loadable query={query}>
        {(slots) =>
          slots.length === 0 ? (
            <EmptyState title="No slots in this range">Use “Generate slots” to create some.</EmptyState>
          ) : (
            <>
              <Table caption="Slots">
                <Thead>
                  <tr>
                    <Th>Date</Th>
                    <Th>Time (Lagos)</Th>
                    <Th>Type</Th>
                    <Th>State</Th>
                    <Th>
                      <span className="sr-only">Actions</span>
                    </Th>
                  </tr>
                </Thead>
                <tbody>
                  {slots.map((s) => (
                    <Tr key={s.id}>
                      <Td>{formatDate(s.startsAt)}</Td>
                      <Td>
                        {formatTime(s.startsAt)}–{formatTime(s.endsAt)}
                      </Td>
                      <Td>{s.typeTitle}</Td>
                      <Td>{slotState(s)}</Td>
                      <Td>
                        {!s.isBooked && (
                          <Button size="sm" variant="secondary" loading={busyId === s.id} onClick={() => toggleOpen(s)}>
                            {s.isOpen ? 'Close' : 'Reopen'}
                          </Button>
                        )}
                      </Td>
                    </Tr>
                  ))}
                </tbody>
              </Table>
              {slots.length >= 500 && (
                <p className="mt-3 text-sm text-ink-faint">Showing the first 500 slots. Narrow the dates to see others.</p>
              )}
            </>
          )
        }
      </Loadable>

      <Modal open={dialog === 'add'} onClose={() => setDialog(null)} title="Add one slot">
        <AddSlotForm
          types={typeList}
          onCancel={() => setDialog(null)}
          onDone={() => {
            setDialog(null);
            setMessage('Slot added.');
            query.reload();
          }}
        />
      </Modal>
      <Modal open={dialog === 'generate'} onClose={() => setDialog(null)} title="Generate slots">
        <GenerateForm
          types={typeList}
          onCancel={() => setDialog(null)}
          onDone={(result) => {
            setDialog(null);
            setMessage(`${result.created} slots created${result.skipped ? `, ${result.skipped} already existed` : ''}.`);
            query.reload();
          }}
        />
      </Modal>
    </>
  );
}