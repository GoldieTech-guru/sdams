import { useState } from 'react';
import { LogOut, UserCheck } from 'lucide-react';
import Button from './ui/Button';
import LinkButton from './ui/LinkButton';
import { useAuth } from '../hooks/useAuth';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import { ROLE_LABEL, homeFor } from '../utils/roles';

// Shown on the sign-in and register pages when someone is already signed in.
export default function AlreadySignedIn() {
  useDocumentTitle('Already signed in');
  const { user, logout } = useAuth();
  const [signingOut, setSigningOut] = useState(false);

  async function switchAccount() {
    setSigningOut(true);
    try {
      await logout();
    } catch {
      // The session is cleared on this device either way, and the sign-in form appears.
    }
  }

  return (
    <div className="mx-auto max-w-lg px-4 py-16 sm:px-6">
      <div className="rounded-xl border border-line bg-white p-8 text-center shadow-sm shadow-brand-900/5">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-100 text-brand-800">
          <UserCheck className="h-7 w-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-semibold">You're already signed in</h1>
        <p className="mt-3 text-ink-soft">
          You're signed in as <strong className="text-ink">{user.fullName}</strong> ({ROLE_LABEL[user.role]}).
          To use a different account, sign out first.
        </p>
        <div className="mt-8 flex flex-col gap-3">
          <LinkButton to={homeFor(user.role)} size="lg">
            Continue to your dashboard
          </LinkButton>
          <Button variant="secondary" size="lg" onClick={switchAccount} loading={signingOut}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            Sign out and use a different account
          </Button>
        </div>
      </div>
    </div>
  );
}