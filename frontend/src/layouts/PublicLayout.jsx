import { useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import Logo from '../components/Logo';
import SkipLink from '../components/SkipLink';
import ScrollToTop from '../components/ScrollToTop';
import LinkButton from '../components/ui/LinkButton';
import { useAuth } from '../hooks/useAuth';
import { homeFor } from '../utils/roles';
import { BRAND_GRADIENT } from '../utils/theme';

const LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/security', label: 'Security' },
  { to: '/help', label: 'Help' },
];

const navClass = ({ isActive }) =>
  `rounded px-3 py-2 text-sm font-medium ${
    isActive
      ? 'text-brand-900 underline decoration-accent-400 decoration-2 underline-offset-8'
      : 'text-ink-soft hover:text-brand-900'
  }`;

const footerLink = 'text-brand-100 hover:text-white focus-visible:outline-white';

export default function PublicLayout() {
  const [open, setOpen] = useState(false);
  const { status, user } = useAuth();
  const signedIn = status === 'authenticated';

  return (
    <div className="flex min-h-screen flex-col">
      <SkipLink />
      <ScrollToTop />

      <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" aria-label="SDAMS home" className="rounded">
            <Logo />
          </Link>

          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {LINKS.map((link) => (
              <NavLink key={link.to} to={link.to} end={link.end} className={navClass}>
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {signedIn ? (
              <LinkButton to={homeFor(user.role)}>Go to dashboard</LinkButton>
            ) : (
              <>
                <LinkButton to="/login" variant="ghost">
                  Sign in
                </LinkButton>
                <LinkButton to="/register">Create account</LinkButton>
              </>
            )}
          </div>

          <button
            type="button"
            className="rounded p-2 text-ink md:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <X className="h-6 w-6" aria-hidden="true" /> : <Menu className="h-6 w-6" aria-hidden="true" />}
          </button>
        </div>

        {open && (
          <div id="mobile-menu" className="border-t border-line bg-white px-4 py-3 md:hidden">
            <nav aria-label="Mobile" className="flex flex-col gap-1">
              {LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  className={navClass}
                  onClick={() => setOpen(false)}
                >
                  {link.label}
                </NavLink>
              ))}
            </nav>
            <div className="mt-3 flex flex-col gap-2">
              {signedIn ? (
                <LinkButton to={homeFor(user.role)} onClick={() => setOpen(false)}>
                  Go to dashboard
                </LinkButton>
              ) : (
                <>
                  <LinkButton to="/login" variant="secondary" onClick={() => setOpen(false)}>
                    Sign in
                  </LinkButton>
                  <LinkButton to="/register" onClick={() => setOpen(false)}>
                    Create account
                  </LinkButton>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      <footer className="text-brand-100" style={{ backgroundImage: BRAND_GRADIENT }}>
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-3">
          <div>
            <div className="inline-block rounded-lg bg-white px-3 py-2">
              <Logo />
            </div>
            <p className="mt-4 max-w-xs text-sm">
              Book appointments, submit documents, and follow every review in one secure place.
            </p>
          </div>

          <nav aria-label="Footer" className="grid grid-cols-2 gap-8 text-sm md:col-span-2 md:max-w-md md:justify-self-end">
            <div>
              <p className="font-semibold text-white">Explore</p>
              <ul className="mt-3 space-y-2">
                <li>
                  <Link to="/security" className={footerLink}>
                    Security
                  </Link>
                </li>
                <li>
                  <Link to="/help" className={footerLink}>
                    Help
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="font-semibold text-white">Sign in</p>
              <ul className="mt-3 space-y-2">
                <li>
                  <Link to="/login" className={footerLink}>
                    Applicant sign in
                  </Link>
                </li>
                <li>
                  <Link to="/staff" className={footerLink}>
                    Staff sign in
                  </Link>
                </li>
                <li>
                  <Link to="/register" className={footerLink}>
                    Create an account
                  </Link>
                </li>
              </ul>
            </div>
          </nav>
        </div>

        <div className="border-t border-white/10">
          <p className="mx-auto max-w-6xl px-4 py-5 text-sm sm:px-6">
            SDAMS is a demonstration system. All data shown is fictional.
          </p>
        </div>
      </footer>
    </div>
  );
}