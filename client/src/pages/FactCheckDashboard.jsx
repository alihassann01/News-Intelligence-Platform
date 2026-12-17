import { useCallback, useState } from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import EditorialInbox from '../components/EditorialInbox';
import Navigation from '../components/Navigation';
import ResourceError from '../components/ResourceError';
import ClaimPanel from '../components/ClaimPanel';
import { getReviewQueue, getStoryClaims } from '../api/claims';
import { useLiveUpdates } from '../context/useLiveUpdates';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage, formatDateTime } from '../utils/presentation';

function SelectedReview({ item, onReview }) {
  const load = useCallback((signal) => getStoryClaims(item.storyId, signal), [item.storyId]);
  const { catchup, stories } = useLiveUpdates();
  const result = useApiResource(load, catchup + ':' + (stories.get(item.storyId) ?? ''));
  return (
    <div className="editorial-panel min-w-0">
      <h2 className="text-xl font-semibold">{item.storyTitle ?? 'Selected story'}</h2>
      <Link to={'/stories/' + item.storyId} className="editorial-link">Open story</Link>
      {item.reason && <p className="mt-2">Flag reason: {item.reason}</p>}
      {result.loading && <p role="status">Loading claim evidence...</p>}
      {!result.loading && result.error &&
        <ResourceError message={apiMessage(result.error, 'Could not load claim evidence.')} onRetry={result.reload} />}
      {result.data &&
        <ClaimPanel storyId={item.storyId} evidence={result.data} role="Fact-Checker" selected={item}
          onSaved={() => { result.reload(); onReview(); }} />}
    </div>
  );
}
SelectedReview.propTypes = {
  item: PropTypes.shape({ storyId: PropTypes.string.isRequired, storyTitle: PropTypes.string, reason: PropTypes.string }).isRequired,
  onReview: PropTypes.func.isRequired,
};

export default function FactCheckDashboard() {
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(null);
  const load = useCallback((signal) => getReviewQueue(page, signal), [page]);
  const { catchup, feed } = useLiveUpdates();
  const queue = useApiResource(load, catchup + ':' + feed);
  const { items = [], pagination } = queue.data ?? {};
  return (
    <>
      <Navigation />
      <main className="editorial-shell">
        <header className="page-intro"><h1 className="editorial-title">Fact Check</h1></header>
        <EditorialInbox />
        <div className="grid gap-5 lg:grid-cols-[1fr_2fr]">
          <section className="editorial-panel self-start">
            <h2 className="text-xl font-semibold">Review queue</h2>
            {queue.loading && !queue.data && <p role="status">Loading review queue...</p>}
            {!queue.loading && queue.error && <ResourceError message={apiMessage(queue.error, 'Could not load the review queue.')} onRetry={queue.reload} />}
            {!queue.loading && !queue.error && items.length === 0 && <p className="mt-2 text-gray-600">No pending reviews on this page.</p>}
            {queue.data && !queue.error && (
              <ol className="mt-2 space-y-2">
                {items.map((item) => (
                  <li key={item.type + item.id}>
                    <button type="button" className="queue-item"
                      aria-pressed={item.id === selected?.id} onClick={() => setSelected(item)}>
                      <span className="block text-sm font-medium">{item.type === 'flag' ? 'Flagged claim' : 'Candidate conflict'}</span>
                      <span className="block break-words">{item.text}</span>
                      <span className="block text-xs text-gray-600">{formatDateTime(item.createdAt)}</span>
                    </button>
                  </li>
                ))}
              </ol>
            )}
            {pagination && (
              <nav aria-label="Review pages" className="mt-3 flex gap-3">
                <button className="underline disabled:opacity-40" disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
                <button className="underline disabled:opacity-40" disabled={page >= pagination.totalPages} onClick={() => setPage(page + 1)}>Next</button>
              </nav>
            )}
          </section>
          {selected ? <SelectedReview key={selected.type + selected.id} item={selected} onReview={queue.reload} /> : items.length > 0 && (
            <p className="editorial-empty self-start">Select a queue item to inspect the evidence.</p>
          )}
        </div>
      </main>
    </>
  );
}
