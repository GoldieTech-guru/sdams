import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import { listNotifications, markAllRead, markRead } from '../../api/notifications';
import Loadable from '../../components/Loadable';
import PageHeader from '../../components/PageHeader';
import Alert from '../../components/ui/Alert';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import Pagination from '../../components/ui/Pagination';
import { useApiQuery } from '../../hooks/useApiQuery';
import { useAsyncAction } from '../../hooks/useAsyncAction';
import { useAuth } from '../../hooks/useAuth';
import { useDocumentTitle } from '../../hooks/useDocumentTitle';
import { formatDateTime } from '../../utils/format';
import { notificationLink } from '../../utils/notificationLink';

const PAGE_SIZE = 20;

export default function NotificationsPage() {
  useDocumentTitle('Notifications');
  const { user } = useAuth();
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const action = useAsyncAction();

  const loader = useCallback(
    () => listNotifications({ unread: unreadOnly ? true : undefined, page, pageSize: PAGE_SIZE }),
    [unreadOnly, page],
  );
  const query = useApiQuery(loader);

  async function run(fn) {
    const outcome = await action.run(fn);
    if (outcome.ok) query.reload();
  }

  return (
    <>
      <PageHeader title="Notifications" description="Updates about your appointments and documents." />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(event) => {
              setUnreadOnly(event.target.checked);
              setPage(1);
            }}
          />
          Show unread only
        </label>
        <Button variant="secondary" size="sm" loading={action.loading} onClick={() => run(markAllRead)}>
          Mark all as read
        </Button>
      </div>

      {action.error && (
        <Alert variant="error" className="mb-4">
          {action.error.message}
        </Alert>
      )}

      <Loadable query={query}>
        {({ notifications, meta }) =>
          notifications.length === 0 ? (
            <EmptyState title={unreadOnly ? 'No unread notifications' : "You're all caught up"} />
          ) : (
            <>
              <ul className="space-y-3">
                {notifications.map((n) => {
                  const link = notificationLink(n.linkPath, user.role);
                  return (
                    <li
                      key={n.id}
                      className={`rounded-lg border p-4 ${n.isRead ? 'border-line bg-white' : 'border-brand-300 bg-brand-50'}`}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <p className="font-medium text-ink">
                            {!n.isRead && <span className="sr-only">Unread: </span>}
                            {n.title}
                          </p>
                          <p className="mt-1 text-sm text-ink-soft">{n.message}</p>
                          <p className="mt-1 text-xs text-ink-faint">{formatDateTime(n.createdAt)}</p>
                        </div>
                        <div className="flex items-center gap-3 text-sm">
                          {link && (
                            <Link to={link} className="font-medium text-brand-800 underline underline-offset-4">
                              Open
                            </Link>
                          )}
                          {!n.isRead && (
                            <Button size="sm" variant="ghost" onClick={() => run(() => markRead(n.id))}>
                              Mark as read
                            </Button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              <Pagination meta={meta} onPage={setPage} />
            </>
          )
        }
      </Loadable>
    </>
  );
}