import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import PageLoader from '../components/ui/PageLoader';
import { homeFor } from '../utils/roles';

// For pages only signed-out visitors should see (sign in, register).
// Once signed in, send people where they were headed, or to their own home.
export default function GuestRoute() {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === 'loading') return <PageLoader />;
  if (status === 'authenticated') {
    const home = homeFor(user.role);
    const wanted = location.state?.from?.pathname;
    // Only honour the saved destination if it is inside this user's own area.
    const destination = wanted && wanted.startsWith(home) ? wanted : home;
    return <Navigate to={destination} replace />;
  }
  return <Outlet />;
}