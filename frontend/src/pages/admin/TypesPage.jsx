import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { createType, listTypes, updateType } from '../../api/appointmentTypes';
import { applyFieldErrors } from '../../api/errors';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Modal from '../../components/ui/Modal';
import { Table, Td, Th, Thead, Tr } from '../../components/ui/Table';
import Textarea from '../../components/ui/Textarea';
import TextField from '../../components/ui/TextField';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';

const loadTypes = () => listTypes({ includeInactive: true });

function TypeForm({ type, onCancel, onDone }) {
  const action = useAsyncAction();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm({
    defaultValues: {
      title: type?.title || '',
      description: type?.description || '',
      durationMinutes: type?.durationMinutes || 30,
    },
  });

  async function onSubmit(values) {
    const body = { ...values, durationMinutes: Number(values.durationMinutes) };
    const outcome = await action.run(() => (type ? updateType(type.id, body) : createType(body)));
    if (outcome.ok) onDone();
    else applyFieldErrors(outcome.error, setError, ['title', 'description', 'durationMinutes']);
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {action.error && <Alert variant="error">{action.error.message}</Alert>}
      <TextField
        label="Title"
        error={errors.title?.message}
        {...register('title', { required: 'Enter a title.', minLength: { value: 3, message: 'At least 3 characters.' } })}
      />
      <Textarea
        label="Description"
        error={errors.description?.message}
        {...register('description', { required: 'Enter a description.' })}
      />
      <TextField
        label="Length in minutes"
        type="number"
        hint="Changing this only affects slots created afterwards."
        error={errors.durationMinutes?.message}
        {...register('durationMinutes', {
          required: 'Enter the length.',
          min: { value: 5, message: 'At least 5 minutes.' },
          max: { value: 240, message: 'At most 240 minutes.' },
        })}
      />
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="secondary" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" loading={action.loading}>
          {type ? 'Save changes' : 'Create type'}
        </Button>
      </div>
    </form>
  );
}

export default function TypesPage() {
  useDocumentTitle('Appointment types');
  const query = useApiQuery(loadTypes);
  const [editing, setEditing] = useState(undefined); // undefined = closed, null = new, object = edit
  const [busyId, setBusyId] = useState(null);
  const toggle = useAsyncAction();

  async function toggleActive(type) {
    setBusyId(type.id);
    const outcome = await toggle.run(() => updateType(type.id, { isActive: !type.isActive }));
    setBusyId(null);
    if (outcome.ok) query.reload();
  }

  return (
    <>
      <PageHeader
        title="Appointment types"
        description="Deactivating a type hides it from new bookings. Existing appointments are not affected."
        actions={<Button onClick={() => setEditing(null)}>New type</Button>}
      />

      {toggle.error && (
        <Alert variant="error" className="mb-5">
          {toggle.error.message}
        </Alert>
      )}

      <Loadable query={query}>
        {(types) =>
          types.length === 0 ? (
            <EmptyState title="No appointment types yet" />
          ) : (
            <Table caption="Appointment types">
              <Thead>
                <tr>
                  <Th>Title</Th>
                  <Th>Length</Th>
                  <Th>Status</Th>
                  <Th>
                    <span className="sr-only">Actions</span>
                  </Th>
                </tr>
              </Thead>
              <tbody>
                {types.map((t) => (
                  <Tr key={t.id}>
                    <Td>
                      <p className="font-medium text-ink">{t.title}</p>
                      <p className="max-w-md text-ink-faint">{t.description}</p>
                    </Td>
                    <Td>{t.durationMinutes} min</Td>
                    <Td>{t.isActive ? 'Active' : 'Inactive'}</Td>
                    <Td>
                      <div className="flex gap-2">
                        <Button size="sm" variant="secondary" onClick={() => setEditing(t)}>
                          Edit
                        </Button>
                        <Button size="sm" variant="ghost" loading={busyId === t.id} onClick={() => toggleActive(t)}>
                          {t.isActive ? 'Deactivate' : 'Activate'}
                        </Button>
                      </div>
                    </Td>
                  </Tr>
                ))}
              </tbody>
            </Table>
          )
        }
      </Loadable>

      <Modal open={editing !== undefined} onClose={() => setEditing(undefined)} title={editing ? 'Edit appointment type' : 'New appointment type'}>
        {editing !== undefined && (
          <TypeForm
            type={editing}
            onCancel={() => setEditing(undefined)}
            onDone={() => {
              setEditing(undefined);
              query.reload();
            }}
          />
        )}
      </Modal>
    </>
  );
}