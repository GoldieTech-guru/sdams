import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Bell, CalendarCheck, ClipboardCheck, FileCheck2, History, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import AuthShell from '../../components/AuthShell';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import PasswordField from '../../components/ui/PasswordField';
import TextField from '../../components/ui/TextField';
import { applyFieldErrors, parseApiError } from '../../api/errors';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { loginSchema } from '../../validation/auth';

const APPLICANT_POINTS = [
  { Icon: CalendarCheck, text: 'Book and manage your appointments online.' },
  { Icon: FileCheck2, text: 'Upload documents and follow each review.' },
  { Icon: Bell, text: 'Get a notification as soon as a decision is made.' },
];

const STAFF_POINTS = [
  { Icon: ClipboardCheck, text: 'Review documents and confirm appointments.' },
  { Icon: Users, text: 'Manage accounts, appointment types, and slots.' },
  { Icon: History, text: 'Every action is recorded in the audit log.' },
];

// The same sign-in form serves everyone. The "staff" version only changes the wording,
// and people are always taken to the right workspace for their role.
export default function LoginPage({ staff = false }) {
  useDocumentTitle(staff ? 'Staff sign in' : 'Sign in');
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
      await login({ ...values, portal: staff ? 'staff' : 'applicant' });    } catch (err) {
      const parsed = parseApiError(err);
      if (!applyFieldErrors(parsed, setError, ['email', 'password'])) setFormError(parsed.message);
    }
  }

  return (
    <AuthShell
      title={staff ? 'Staff sign in' : 'Sign in'}
      subtitle={
        staff
          ? 'For verification officers and administrators.'
          : 'Welcome back. Enter your details to continue.'
      }
      panelTitle={staff ? 'Your workspace' : 'Everything in one place'}
      points={staff ? STAFF_POINTS : APPLICANT_POINTS}
    >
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

      <div className="mt-6 space-y-2 text-sm text-ink-soft">
        {staff ? (
          <p>
            Applying for an appointment?{' '}
            <Link to="/login" className="font-medium text-brand-800 underline underline-offset-4">
              Applicant sign in
            </Link>
          </p>
        ) : (
          <>
            <p>
              New here?{' '}
              <Link to="/register" className="font-medium text-brand-800 underline underline-offset-4">
                Create an account
              </Link>
            </p>
            <p>
              Staff member?{' '}
              <Link to="/staff" className="font-medium text-brand-800 underline underline-offset-4">
                Staff sign in
              </Link>
            </p>
          </>
        )}
      </div>

      {import.meta.env.DEV && (
        <details className="mt-8 rounded-md border border-line bg-brand-50 p-4 text-sm text-ink-soft">
          <summary className="cursor-pointer font-medium text-ink">Demo accounts (development only)</summary>
          <ul className="mt-2 space-y-1">
            <li>Administrator: admin@example.com</li>
            <li>Verification officer: officer@example.com</li>
            <li>Applicants: applicant1@example.com, applicant2@example.com</li>
          </ul>
          <p className="mt-2">The password is SEED_DEMO_PASSWORD in backend/.env.</p>
        </details>
      )}
    </AuthShell>
  );
}