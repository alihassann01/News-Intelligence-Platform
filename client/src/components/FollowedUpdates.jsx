import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getFollows, unfollow } from '../api/notifications';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage } from '../utils/presentation';
import ResourceError from './ResourceError';

export default function FollowedUpdates() {
  const { data, loading, error, reload } = useApiResource(getFollows);
  const [busy, setBusy] = useState(false);
  const [removed, setRemoved] = useState(null);
  const [saveError, setSaveError] = useState(null);
  const entries = data?.follows ?? [];

  const stopFollowing = async (item) => {
    setBusy(true);
    setSaveError(null);
    try {
      await unfollow(item.kind, item.target);
      setRemoved(item.label || item.kind);
      reload();
    } catch (error) {
      setSaveError(apiMessage(error, 'Could not unfollow this item.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <aside className="editorial-panel self-start" aria-labelledby="following-heading">
      <h2 id="following-heading" className="updates-panel-heading">Following</h2>
      {loading && !data && <p role="status">Loading follows...</p>}
      {error && <ResourceError message={apiMessage(error, 'Could not load follows.')} onRetry={reload} />}
      {saveError && <p role="alert" className="mt-3 text-red-700">{saveError}</p>}
      {removed && <p role="status" className="editorial-muted mt-2 text-sm">Unfollowed {removed}.</p>}
      {data && !entries.length && <p className="editorial-muted text-sm">Follow stories or topics to receive updates here.</p>}
      <ul className="following-list">
        {entries.map((item) => (
          <li key={item.kind + ':' + item.target}>
            <p className="editorial-label">{item.kind}</p>
            {item.label ? (
              <Link className="editorial-link font-semibold" to={item.kind === 'story'
                ? '/stories/' + item.target
                : '/stories?topic=' + encodeURIComponent(item.target)}>
                {item.label}
              </Link>
            ) : <p className="editorial-muted">Unavailable {item.kind}</p>}
            <button type="button" className="editorial-outline" disabled={busy || loading}
              onClick={() => stopFollowing(item)} aria-label={'Unfollow ' + (item.label || item.kind)}>Unfollow</button>
          </li>
        ))}
      </ul>
    </aside>
  );
}
