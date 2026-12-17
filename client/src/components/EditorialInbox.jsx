import { Link } from 'react-router-dom';
import { getNotifications } from '../api/notifications';
import { useLiveUpdates } from '../context/useLiveUpdates';
import { useApiResource } from '../hooks/useApiResource';
import ResourceError from './ResourceError';

const load = (signal) => getNotifications(1, signal, true);

export default function EditorialInbox() {
  const { catchup, notifications } = useLiveUpdates();
  const { data, error, reload } = useApiResource(load, catchup + ':' + notifications);
  const entries = data?.notifications.slice(0, 4);

  return (
    <section className="editorial-panel mb-5" aria-labelledby="editorial-inbox-heading">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="editorial-inbox-heading" className="font-semibold">Hall of Fame updates</h2>
        <Link className="editorial-link" to="/notifications">Open inbox</Link>
      </div>
      {error && <ResourceError message="Could not load Hall of Fame updates." onRetry={reload} />}
      {entries?.length === 0 && <p className="editorial-muted mt-2">No Hall of Fame updates yet.</p>}
      {entries?.length > 0 && <ul className="mt-2 space-y-2">
        {entries.map((entry) => <li key={entry.id}>
          <Link className="editorial-link" to={'/stories/' + entry.storyId +
            (entry.type === 'IMPACT_SUGGESTED' ? '#impact' : '#explainer')}>{entry.message}</Link>
        </li>)}
      </ul>}
    </section>
  );
}
