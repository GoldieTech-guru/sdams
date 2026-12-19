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
import { loginSchema } from '../../validation/auth';

export default function LoginPage() {
  useDocumentTitle('Sign in');
  const { login } = useAuth();
  const [formError, setFormError] = useState(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    mode: 'onTouched',
    defaultValues: { email: '', password: '' },
  });

  async function onSubmit(values) {
    setFormError(null);
    try {
      // On success the route guard moves the user to the right place.
      await login(values);
    } catch (err) {
      const parsed = parseApiError(err);
      if (!applyFieldErrors(parsed, setError, ['email', 'password'])) setFormError(parsed.message);
    }
  }

  return (
    <div className="mx-auto max-w-md px-4 py-16 sm:px-6">
      <h1 className="text-3xl font-semibold tracking-tight">Sign in</h1>
      <p className="mt-2 text-ink-soft">Welcome back. Enter your details to continue.</p>

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
        {formError && <Alert variant="error">{formError}</Alert>}

        <TextField
          label="Email address"
          type="email"
          autoComplete="email"
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Sign in
        </Button>
      </form>

      <p className="mt-6 text-sm text-ink-soft">
        New here?{' '}
        <Link to="/register" className="font-medium text-brand-800 underline underline-offset-4">
          Create an account
        </Link>
      </p>

      {import.meta.env.DEV && (
        <details className="mt-8 rounded-md border border-line bg-white p-4 text-sm text-ink-soft">
          <summary className="cursor-pointer font-medium text-ink">Demo accounts (development only)</summary>
          <ul className="mt-2 space-y-1">
            <li>applicant1@example.com, applicant2@example.com</li>
            <li>officer@example.com</li>
            <li>admin@example.com</li>
          </ul>
          <p className="mt-2">The password is SEED_DEMO_PASSWORD in backend/.env.</p>
        </details>
      )}
    </div>
  );
}