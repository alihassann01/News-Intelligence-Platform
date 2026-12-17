import { useCallback, useState } from 'react';
import { Link } from 'react-router-dom';
import Navigation from '../components/Navigation';
import ResourceError from '../components/ResourceError';
import FollowedUpdates from '../components/FollowedUpdates';
import { useAuth } from '../context/useAuth';
import { getNotifications, markAllNotificationsRead, markNotificationRead } from '../api/notifications';
import { useLiveUpdates } from '../context/useLiveUpdates';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage, formatDateTime } from '../utils/presentation';

const updateTypes = {
  NEW_STORY: 'New story', STORY_UPDATE: 'Article update',
  CLAIM_CONFLICT: 'Claim comparison', CLAIM_VERDICT: 'Verdict', SYSTEM: 'System update',
  IMPACT_SUGGESTED: 'Hall of Fame suggestion', EXPLAINER_REQUESTED: 'Hall of Fame approval',
  EXPLAINER_READY: 'Explainer ready for review'
};

export default function Notifications() {
  const { user } = useAuth();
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
      <main className="editorial-shell">
        <header className="page-intro">
          <h1 className="editorial-title">Updates</h1>
          {unreadCount != null && <p className="editorial-muted">{unreadCount} unread</p>}
        </header>
        <div className={user.role === 'Admin' ? 'updates-inbox' : 'updates-layout'}>
          <section className="min-w-0" aria-labelledby="notifications-heading">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 id="notifications-heading" className="updates-panel-heading">Notifications</h2>
              <button type="button" disabled={saving || !unreadCount} onClick={() => markRead()}
                className="editorial-outline">Mark all as read</button>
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
                <li key={entry.id} className={entry.isRead ? 'notification-entry' : 'notification-entry notification-unread'}>
                  <p className="editorial-label">{updateTypes[entry.type] ?? 'Story update'}</p>
                  <p className="break-words">{entry.message}</p>
                  <p className="text-sm text-gray-600">{formatDateTime(entry.createdAt)} &middot; {entry.isRead ? 'Read' : 'Unread'}</p>
                  <div className="mt-2 flex flex-wrap gap-3 text-sm">
                    {entry.storyId && <Link className="editorial-link" to={'/stories/' + entry.storyId +
                      (['CLAIM_VERDICT', 'CLAIM_CONFLICT'].includes(entry.type) ? '/claims' : entry.type === 'IMPACT_SUGGESTED' ? '#impact' :
                        ['EXPLAINER_REQUESTED', 'EXPLAINER_READY'].includes(entry.type) ? '#explainer' : '#timeline')}>Open story</Link>}
                    {!entry.isRead && <button type="button" className="editorial-link" disabled={saving}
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
          </section>
          {user.role !== 'Admin' && <FollowedUpdates />}
        </div>
      </main>
    </>
  );
}
