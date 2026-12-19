import { ShieldAlert } from 'lucide-react';
import LinkButton from '../components/ui/LinkButton';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { homeFor } from '../utils/roles';

export default function ForbiddenPage() {
  const { user } = useAuth();
  useDocumentTitle('Access denied');

  return (
    <main className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <ShieldAlert className="mx-auto h-10 w-10 text-accent-600" aria-hidden="true" />
        <h1 className="mt-4 text-3xl font-semibold">You don't have access to this page</h1>
        <p className="mt-3 text-ink-soft">
          Your account type doesn't include this area. If you think this is a mistake, contact an
          administrator.
        </p>
        <LinkButton to={user ? homeFor(user.role) : '/'} className="mt-6">
          Back to your dashboard
        </LinkButton>
      </div>
    </main>
  );
}