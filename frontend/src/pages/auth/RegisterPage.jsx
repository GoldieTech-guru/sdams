import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link } from 'react-router-dom';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import PasswordField from '../../components/ui/PasswordField';
import TextField from '../../components/ui/TextField';
import { applyFieldErrors, parseApiError } from '../../api/errors';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { registerSchema } from '../../validation/auth';

export default function RegisterPage() {
  useDocumentTitle('Create an account');
  const { register: registerAccount } = useAuth();
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onTouched',
    defaultValues: { fullName: '', email: '', password: '', confirmPassword: '' },
  });

  async function onSubmit(values) {
    setFormError(null);
    try {
      // Creates the account, then signs in. The route guard then moves the user on.
      await registerAccount(values);
    } catch (err) {
      const parsed = parseApiError(err);
      if (!applyFieldErrors(parsed, setError, ['fullName', 'email', 'password'])) {
        setFormError(parsed.message);
      }
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Create an account</h1>
      <p className="mt-2 text-ink-soft">It takes about a minute.</p>

      <Alert variant="info" className="mt-6">
        This is a demonstration. Please use made-up details and do not enter real personal
        information.
      </Alert>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-5">
        {formError && <Alert variant="error">{formError}</Alert>}

        <TextField
          label="Full name"
          autoComplete="name"
          error={errors.fullName?.message}
          {...register('fullName')}
        />
        <TextField
          label="Email address"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="new-password"
          hint="At least 12 characters, with an uppercase letter, a lowercase letter, and a number."
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordField
          label="Confirm password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />

        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Create account
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-soft">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand-800 underline underline-offset-4">
          Sign in
        </Link>
      </p>
    </div>
  );
}