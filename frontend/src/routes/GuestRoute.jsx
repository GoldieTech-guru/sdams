import { Navigate, Outlet, useLocation } from 'react-router-dom';
import AlreadySignedIn from '../components/AlreadySignedIn';
import PageLoader from '../components/ui/PageLoader';
import { useAuth } from '../hooks/useAuth';
import { homeFor } from '../utils/roles';

// For pages only signed-out visitors should use (sign in, staff sign in, register).
export default function GuestRoute() {
  const { status, user, justSignedIn } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <PageLoader />;

  if (status === 'authenticated') {
    // Anyone who comes to these pages while signed in is told so, never silently signed in again.
    if (!justSignedIn) return <AlreadySignedIn />;

    // Right after submitting the form: go where they were headed, or to their own home.
    const home = homeFor(user.role);
    const wanted = location.state?.from?.pathname;
    // Only honour the saved destination if it is inside this user's own area.
    const destination = wanted && wanted.startsWith(home) ? wanted : home;
    return <Navigate to={destination} replace />;
  }

  return <Outlet />;
}