import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { changePassword } from '../api/auth';
import { applyFieldErrors } from '../api/errors';
import PageHeader from '../components/PageHeader';
import Alert from '../components/ui/Alert';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';
import PasswordField from '../components/ui/PasswordField';
import { useAsyncAction } from '../hooks/useAsyncAction';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ROLE_LABEL } from '../utils/roles';
import { changePasswordSchema } from '../validation/auth';

export default function AccountPage() {
  useDocumentTitle('Account');
  const { user } = useAuth();
  const action = useAsyncAction();
  const [changed, setChanged] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(changePasswordSchema),
    mode: 'onTouched',
    defaultValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
  });

  async function onSubmit(values) {
    setChanged(false);
    const outcome = await action.run(() =>
      changePassword({ currentPassword: values.currentPassword, newPassword: values.newPassword }),
    );

    if (outcome.ok) {
      reset();
      setChanged(true);
    } else if (outcome.error.code === 'INVALID_CURRENT_PASSWORD') {
      setError('currentPassword', { type: 'server', message: outcome.error.message });
    } else {
      applyFieldErrors(outcome.error, setError, ['currentPassword', 'newPassword']);
    }
  }

  const showAlert =
    action.error &&
    action.error.code !== 'INVALID_CURRENT_PASSWORD' &&
    action.error.code !== 'VALIDATION_ERROR';

  return (
    <>
      <PageHeader title="Account" description="Your details and your password." />

      <div className="grid max-w-4xl gap-6 lg:grid-cols-2">
        <Card className="lg:self-start">
          <h2 className="text-xl font-semibold">Your details</h2>
          <dl className="mt-4 space-y-3">
            <div>
              <dt className="text-sm text-ink-soft">Name</dt>
              <dd className="font-medium">{user.fullName}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-soft">Email</dt>
              <dd className="font-medium">{user.email}</dd>
            </div>
            <div>
              <dt className="text-sm text-ink-soft">Account type</dt>
              <dd className="font-medium">{ROLE_LABEL[user.role]}</dd>
            </div>
          </dl>
        </Card>

        <Card>
          <h2 className="text-xl font-semibold">Change your password</h2>
          <p className="mt-1 text-sm text-ink-soft">
            You will stay signed in here. Every other device will be signed out.
          </p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-5 space-y-5">
            {changed && (
              <Alert variant="success" title="Password changed">
                Your other sessions have been signed out.
              </Alert>
            )}
            {showAlert && <Alert variant="error">{action.error.message}</Alert>}

            <PasswordField
              label="Current password"
              autoComplete="current-password"
              error={errors.currentPassword?.message}
              {...register('currentPassword')}
            />
            <PasswordField
              label="New password"
              autoComplete="new-password"
              hint="At least 12 characters, with an uppercase letter, a lowercase letter, and a number."
              error={errors.newPassword?.message}
              {...register('newPassword')}
            />
            <PasswordField
              label="Confirm new password"
              autoComplete="new-password"
              error={errors.confirmPassword?.message}
              {...register('confirmPassword')}
            />

            <Button type="submit" loading={action.loading}>
              Change password
            </Button>
          </form>
        </Card>
      </div>
    </>
  );
}