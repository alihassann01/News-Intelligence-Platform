import { useState } from 'react';
import { Link } from 'react-router-dom';
import Navigation from '../components/Navigation';
import ResourceError from '../components/ResourceError';
import OperationsHistory from '../components/OperationsHistory';
import { CreateSourceForm, SourceCard } from '../components/SourceForms';
import { getSources } from '../api/sources';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage } from '../utils/presentation';

export default function SourceManager() {
  const { data, loading, error, reload } = useApiResource(getSources);
  const [created, setCreated] = useState(false);
  const [historyRefresh, setHistoryRefresh] = useState(0);
  const sources = data?.sources ?? [];

  return (
    <>
      <Navigation />
      <main className="container mx-auto max-w-5xl p-4 sm:p-8">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-3xl font-bold">News sources</h1>
          <Link to="/articles/import" className="text-blue-700 underline">Import an article</Link>
        </div>
        <CreateSourceForm onCreated={() => { setCreated(true); reload(); }} />
        {created && <p role="status" className="mt-3 text-sm text-green-800">Source added.</p>}

        <h2 className="mb-3 mt-6 text-xl font-semibold">Configured sources</h2>
        {loading && <p role="status" className="mb-3">Loading sources...</p>}
        {error && <ResourceError message={apiMessage(error, 'Could not load sources.')} onRetry={reload} />}
        {!loading && !error && sources.length === 0 && <p className="text-gray-600">No sources configured yet.</p>}
        <div className="grid gap-3">
          {sources.map((source) => (
            <SourceCard key={source.id} source={source} onUpdated={reload}
              onIngestionFinished={() => setHistoryRefresh((value) => value + 1)} />
          ))}
        </div>
        <OperationsHistory refreshKey={historyRefresh} />
      </main>
    </>
  );
}
