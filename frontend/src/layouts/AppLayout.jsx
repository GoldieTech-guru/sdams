import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import Logo from '../components/Logo';
import NotificationBell from '../components/NotificationBell';
import SkipLink from '../components/SkipLink';
import ScrollToTop from '../components/ScrollToTop';
import Button from '../components/ui/Button';
import { useAuth } from '../hooks/useAuth';
import { NAV_ITEMS } from '../config/navigation';
import { ROLE_LABEL, homeFor } from '../utils/roles';

const navClass = ({ isActive }) =>
  `rounded-md px-3 py-2 text-sm font-medium ${
    isActive ? 'bg-brand-800 text-white' : 'text-ink-soft hover:bg-brand-50 hover:text-brand-900'
  }`;

function initialsOf(name) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('');
}

export default function AppLayout() {
  const { user, logout, acknowledgeSignIn } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const items = NAV_ITEMS[user.role] || [];

  // The dashboard has appeared, so the sign-in pages should stop forwarding people here.
  useEffect(() => {
    acknowledgeSignIn();
  }, [acknowledgeSignIn]);

  async function handleSignOut() {
    setSigningOut(true);
    // Leave the protected area first. If the session were cleared while still inside it,
    // the route guard would send the person to the sign-in page instead of home.
    navigate('/', { replace: true });
    try {
      await logout();
    } catch {
      // The session is cleared on this device either way.
    }
  }

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ backgroundImage: 'linear-gradient(180deg, #e8eef6 0px, #f6f5f1 320px)' }}
    >
      <SkipLink />
      <ScrollToTop />

      <header className="sticky top-0 z-30 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
            <Link to={homeFor(user.role)} aria-label="SDAMS dashboard" className="rounded">
              <Logo />
            </Link>
            <nav aria-label="Main" className="flex flex-wrap gap-1">
              {items.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={navClass}>
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell to={`${homeFor(user.role)}/notifications`} />
            <div className="hidden items-center gap-3 sm:flex">
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-800 text-sm font-semibold text-white"
              >
                {initialsOf(user.fullName)}
              </span>
              <div className="text-right leading-tight">
                <p className="text-sm font-medium text-ink">{user.fullName}</p>
                <p className="text-xs text-ink-faint">{ROLE_LABEL[user.role]}</p>
              </div>
            </div>
            <Button variant="secondary" size="sm" onClick={handleSignOut} loading={signingOut}>
              <LogOut className="h-4 w-4" aria-hidden="true" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      <main id="main" tabIndex={-1} className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 focus:outline-none sm:px-6">
        <Outlet />
      </main>
    </div>
  );
}