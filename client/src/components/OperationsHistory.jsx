import { useCallback, useState } from 'react';
import PropTypes from 'prop-types';
import ResourceError from './ResourceError';
import { getIngestionRuns, getSecurityEvents } from '../api/sources';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage, formatDateTime } from '../utils/presentation';

const runLabels = {
  running: 'Running',
  completed: 'Completed',
  partial: 'Completed with errors',
  failed: 'Failed',
  interrupted: 'Interrupted',
};

const triggers = { scheduled: 'Scheduled', admin: 'Admin run', 'manual-import': 'Manual import' };
const failureLabels = {
  FeedUnavailable: 'Could not load the feed',
  ArticleProcessingError: 'One or more articles could not be processed',
  InvalidArticle: 'Invalid article data',
  SourceUnavailable: 'Source disabled or lease lost',
  LeaseExpired: 'Worker did not finish before its lease expired',
  InternalServerError: 'Unexpected processing error',
};

export default function OperationsHistory({ refreshKey }) {
  const [mode, setMode] = useState('runs');
  const [page, setPage] = useState(1);
  const showRuns = mode === 'runs';
  const load = useCallback((signal) => (
    mode === 'runs' ? getIngestionRuns(page, signal) : getSecurityEvents(page, signal)
  ), [mode, page]);
  const { data, loading, error, reload } = useApiResource(load, refreshKey);
  const records = (showRuns ? data?.runs : data?.events) ?? [];
  const pagination = data?.pagination;

  return (
    <section className="mt-8 border-t pt-5" aria-labelledby="operations-history-title">
      <h2 id="operations-history-title" className="mb-3 text-xl font-semibold">Operations history</h2>
      <div className="mb-4 flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-medium">
          History type
          <select value={mode} onChange={(event) => { setMode(event.target.value); setPage(1); }}
            className="rounded border bg-white px-3 py-2 font-normal">
            <option value="runs">Ingestion runs</option>
            <option value="security">Security events</option>
          </select>
        </label>
        <button type="button" onClick={reload} disabled={loading}
          className="rounded border px-3 py-2 text-sm hover:bg-gray-100 disabled:opacity-50">
          Refresh history
        </button>
      </div>

      {loading && <p role="status">Loading history...</p>}
      {!loading && error && <ResourceError message={apiMessage(error, 'Could not load history.')} onRetry={reload} />}
      {!loading && !error && records.length === 0 && <p className="text-gray-600">No {showRuns ? 'ingestion runs' : 'security events'} recorded yet.</p>}
      {!loading && !error && records.length > 0 && (
        <>
          <ul className="divide-y rounded border">
            {records.map((record) => (
              <li key={record.id} className="p-3">
                {showRuns ? (
                  <>
                    <h3 className="font-semibold">{record.sourceName} &middot; {runLabels[record.status]}</h3>
                    <p className="text-sm text-gray-600">{triggers[record.trigger]} &middot; {formatDateTime(record.startedAt)}</p>
                    <p className="mt-1 text-sm text-gray-700">
                      {record.summary.saved} saved, {record.summary.skipped} skipped, {record.summary.errors} errors,
                      {' '}{record.summary.claimsExtracted} claims extracted
                    </p>
                    {record.errorCode && <p className="mt-1 text-sm text-red-700">{failureLabels[record.errorCode] || 'Processing error'}</p>}
                  </>
                ) : (
                  <>
                    <h3 className="font-semibold">{record.type === 'failed-login' ? 'Failed sign-in' : 'Access denied'}</h3>
                    <p className="text-sm text-gray-600">{record.method} {record.route} &middot; {formatDateTime(record.occurredAt)}</p>
                  </>
                )}
                <p className="mt-1 break-all text-xs text-gray-600">Request ID {record.requestId}</p>
              </li>
            ))}
          </ul>
          <nav aria-label="History pages" className="mt-3 flex flex-wrap items-center gap-3 text-sm">
            <button type="button" onClick={() => setPage(page - 1)} disabled={page <= 1}
              className="rounded border px-3 py-2 disabled:opacity-40">Previous</button>
            <span>Page {pagination.currentPage} of {pagination.totalPages}</span>
            <button type="button" onClick={() => setPage(page + 1)} disabled={page >= pagination.totalPages}
              className="rounded border px-3 py-2 disabled:opacity-40">Next</button>
          </nav>
        </>
      )}
    </section>
  );
}

OperationsHistory.propTypes = { refreshKey: PropTypes.number.isRequired };
