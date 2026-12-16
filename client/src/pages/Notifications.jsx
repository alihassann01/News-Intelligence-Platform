import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import Navigation from '../components/Navigation';
import ResourceError from '../components/ResourceError';
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../api/notifications';
import { useLiveUpdates } from '../context/useLiveUpdates';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage, formatDateTime } from '../utils/presentation';

export default function Notifications() {
  const [page, setPage] = useState(1);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState(null);
  const { connected, catchup, notifications, unreadCount, reloadUnread } = useLiveUpdates();
  const load = useCallback((signal) => getNotifications(page, signal), [page]);
  const { data, loading, error, reload } = useApiResource(load, catchup + ':' + notifications);
  const entries = data?.pagination.currentPage === page ? data.notifications : null;

  const markRead = async (id) => {
    setSaveError(null);
    setSaving(true);
    try {
      if (id) await markNotificationRead(id);
      else await markAllNotificationsRead();
      reload();
      reloadUnread();
    } catch (error) {
      setSaveError(apiMessage(error, 'Could not update notifications.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Navigation />
      <main className="container mx-auto max-w-3xl p-4 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-3xl font-bold">Notifications</h1>
          <button type="button" disabled={saving || !unreadCount} onClick={() => markRead()}
            className="rounded border px-3 py-2 text-sm disabled:opacity-40">Mark all as read</button>
        </div>
        {!connected && <p role="status" className="mt-3 rounded border p-3 text-sm">
          Live connection unavailable. Notifications refresh periodically while this page is open.
          <button type="button" onClick={() => { reload(); reloadUnread(); }} className="ml-2 underline">Refresh now</button>
        </p>}
        {saveError && <p role="alert" className="mt-3 text-red-700">{saveError}</p>}
        {error && <ResourceError message={apiMessage(error, 'Could not load notifications.')} onRetry={reload} />}
        {loading && !entries && <p role="status" className="mt-3">Loading notifications...</p>}
        {entries?.length === 0 && <p className="mt-3 text-gray-600">No notifications on this page.</p>}
        <ul className="mt-4 space-y-2">
          {entries?.map((entry) => (
            <li key={entry.id} className={entry.isRead ? 'rounded border p-3' : 'rounded border bg-blue-50 p-3'}>
              <p className="break-words">{entry.message}</p>
              <p className="text-sm text-gray-600">{formatDateTime(entry.createdAt)} ? {entry.isRead ? 'Read' : 'Unread'}</p>
              <div className="mt-2 flex flex-wrap gap-3 text-sm text-blue-700">
                {entry.storyId && <Link className="underline" to={'/stories/' + entry.storyId}>Open story</Link>}
                {!entry.isRead && <button type="button" className="underline disabled:opacity-40" disabled={saving}
                  onClick={() => markRead(entry.id)}>Mark as read</button>}
              </div>
            </li>
          ))}
        </ul>
        {entries && (page > 1 || data.pagination.totalPages > 1) && (
          <nav aria-label="Notification pages" className="mt-4 flex items-center gap-3">
            <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}
              className="underline disabled:opacity-40">Previous</button>
            <span>Page {page}</span>
            <button type="button" disabled={page >= data.pagination.totalPages} onClick={() => setPage(page + 1)}
              className="underline disabled:opacity-40">Next</button>
          </nav>
        )}
      </main>
    </>
  );
}
