import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, CalendarCheck, FileCheck2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import AuthShell from '../../components/AuthShell';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import PasswordField from '../../components/ui/PasswordField';
import TextField from '../../components/ui/TextField';
import { applyFieldErrors, parseApiError } from '../../api/errors';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { registerSchema } from '../../validation/auth';

const POINTS = [
  { Icon: CalendarCheck, text: 'Book an appointment in a few clicks.' },
  { Icon: FileCheck2, text: 'Submit your documents and see exactly where each one stands.' },
  { Icon: Bell, text: 'Be told straight away when something needs your attention.' },
];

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
    <AuthShell
      title="Create an account"
      subtitle="It takes about a minute."
      panelTitle="Get started today"
      points={POINTS}
    >
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 space-y-5">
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
    </AuthShell>
  );
}