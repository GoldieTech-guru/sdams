import { useCallback, useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { listAppointments } from '../../api/appointments';
import { uploadDocument } from '../../api/documents';
import { applyFieldErrors } from '../../api/errors';
import Alert from '../ui/Alert';
import Button from '../ui/Button';
import Select from '../ui/Select';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { validateUploadFile } from '../../utils/files';
import { formatDateTime } from '../../utils/format';
import { CATEGORY_OPTIONS } from '../../utils/labels';

// Used for a new upload, or (when `replaces` is given) a replacement version.
export default function UploadForm({ replaces = null, onUploaded }) {
  const fileId = useId();
  const [file, setFile] = useState(null);
  const [fileError, setFileError] = useState(null);
  const [inputKey, setInputKey] = useState(0);
  const action = useAsyncAction();

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({ defaultValues: { category: '', appointmentId: '' } });

  const loadAppointments = useCallback(
    () =>
      replaces
        ? Promise.resolve({ appointments: [] })
        : listAppointments({ active: true, upcoming: true, pageSize: 50 }),
    [replaces],
  );
  const appointments = useApiQuery(loadAppointments);

  function handleFile(event) {
    const chosen = event.target.files?.[0] ?? null;
    setFile(chosen);
    setFileError(chosen ? validateUploadFile(chosen) : null);
  }

  async function onSubmit(values) {
    const problem = validateUploadFile(file);
    setFileError(problem);
    if (problem) return;

    const outcome = await action.run(() =>
      uploadDocument({
        file,
        category: replaces ? undefined : values.category,
        appointmentId: values.appointmentId || undefined,
        replacesId: replaces ? replaces.id : undefined,
      }),
    );

    if (outcome.ok) {
      setFile(null);
      setInputKey((n) => n + 1);
      reset();
      if (onUploaded) onUploaded(outcome.result);
    } else {
      applyFieldErrors(outcome.error, setError, ['category', 'appointmentId']);
    }
  }

  const appointmentOptions = (appointments.data?.appointments || []).map((a) => ({
    value: a.id,
    label: `${a.slot.appointmentType.title} · ${formatDateTime(a.slot.startsAt)}`,
  }));

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-5">
      {action.error && <Alert variant="error">{action.error.message}</Alert>}

      {!replaces && (
        <Select
          label="Document type"
          placeholder="Choose a type…"
          options={CATEGORY_OPTIONS}
          error={errors.category?.message}
          {...register('category', { required: 'Choose a document type.' })}
        />
      )}

      <div>
        <label htmlFor={fileId} className="mb-1.5 block text-sm font-medium text-ink">
          File
        </label>
        <input
          key={inputKey}
          id={fileId}
          type="file"
          accept="application/pdf,image/jpeg,image/png"
          onChange={handleFile}
          aria-invalid={fileError ? 'true' : undefined}
          aria-describedby={`${fileId}-hint${fileError ? ` ${fileId}-error` : ''}`}
          className="block w-full rounded-md border border-line bg-white p-2 text-sm file:mr-3 file:rounded file:border-0 file:bg-brand-100 file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-brand-900"
        />
        <p id={`${fileId}-hint`} className="mt-1.5 text-sm text-ink-faint">
          PDF, JPEG, or PNG, up to 5 MB.
        </p>
        {fileError && (
          <p id={`${fileId}-error`} className="mt-1.5 text-sm font-medium text-red-700">
            {fileError}
          </p>
        )}
      </div>

      {!replaces && appointmentOptions.length > 0 && (
        <Select
          label="Link to an appointment (optional)"
          placeholder="Not linked to an appointment"
          options={appointmentOptions}
          error={errors.appointmentId?.message}
          {...register('appointmentId')}
        />
      )}

      <Button type="submit" loading={action.loading}>
        {replaces ? 'Upload replacement' : 'Upload document'}
      </Button>
    </form>
  );
}