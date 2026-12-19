import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell } from 'lucide-react';
import { getUnreadCount } from '../api/notifications';

export default function NotificationBell({ to }) {
  const [count, setCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      getUnreadCount()
        .then((n) => {
          if (!cancelled) setCount(n);
        })
        .catch(() => {});

    load();
    const timer = setInterval(load, 60000);
    window.addEventListener('notifications:changed', load);
    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener('notifications:changed', load);
    };
  }, []);

  return (
    <Link
      to={to}
      aria-label={count > 0 ? `Notifications, ${count} unread` : 'Notifications'}
      className="relative rounded-md p-2 text-ink-soft hover:bg-brand-50 hover:text-brand-900"
    >
      <Bell className="h-5 w-5" aria-hidden="true" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-600 px-1 text-[10px] font-semibold text-white"
        >
          {count > 9 ? '9+' : count}
        </span>
      )}
    </Link>
  );
}