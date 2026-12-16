import { useState } from 'react';
import { Link } from 'react-router-dom';
import Navigation from '../components/Navigation';
import ResourceError from '../components/ResourceError';
import { getImportSources, importArticle } from '../api/sources';
import { useAuth } from '../context/AuthContext';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage } from '../utils/presentation';

const fieldClass = 'rounded border px-3 py-2 font-normal';

export default function ManualImport() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useApiResource(getImportSources);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [submitError, setSubmitError] = useState('');
  const sources = data?.sources ?? [];

  const submit = async (event) => {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const date = new Date(form.get('publishedDate'));
    setNotice('');
    setSubmitError('');
    if (Number.isNaN(date.getTime()) || date.getTime() > Date.now()) {
      setSubmitError('Enter a valid publication time in the past.');
      return;
    }

    setBusy(true);
    try {
      const { data } = await importArticle({
        sourceId: form.get('sourceId'),
        title: form.get('title').trim(),
        url: form.get('url').trim(),
        content: form.get('content').trim(),
        publishedDate: date.toISOString(),
      });
      if (data.summary.saved) {
        setNotice('Article imported into the story feed.');
        element.reset();
      } else {
        setNotice('This version was already imported.');
      }
    } catch (err) {
      setSubmitError(apiMessage(err, 'Could not import the article.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Navigation />
      <main className="container mx-auto max-w-3xl p-4 sm:p-8">
        <h1 className="mb-5 text-3xl font-bold">Import an article</h1>
        {loading && <p role="status">Loading manual sources...</p>}
        {!loading && error && <ResourceError message={apiMessage(error, 'Could not load manual sources.')} onRetry={reload} />}
        {!loading && !error && sources.length === 0 && (
          <p className="text-gray-700">
            An administrator needs to activate a Manual source before articles can be imported.
            {user.role === 'Admin' && <Link to="/admin/sources" className="ml-2 text-blue-700 underline">Manage sources</Link>}
          </p>
        )}

        {!loading && !error && sources.length > 0 && (
          <form onSubmit={submit} className="rounded-lg border bg-white p-4">
            <fieldset disabled={busy} className="grid gap-4">
              <label className="grid gap-1 text-sm font-medium">
                Manual source
                <select name="sourceId" required defaultValue="" className={fieldClass}>
                  <option value="" disabled>Select a source</option>
                  {sources.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Title
                <input name="title" required maxLength={300} className={fieldClass} />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Article URL
                <input name="url" type="url" required maxLength={2048} className={fieldClass} />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Publication time (local)
                <input name="publishedDate" type="datetime-local" required className={fieldClass} />
              </label>
              <label className="grid gap-1 text-sm font-medium">
                Article content
                <textarea name="content" required rows={8} maxLength={50000} className={fieldClass} />
              </label>
              <button type="submit" className="justify-self-start rounded bg-blue-700 px-4 py-2 text-white disabled:opacity-50">
                {busy ? 'Importing article...' : 'Import article'}
              </button>
            </fieldset>
            {submitError && <p role="alert" className="mt-3 text-sm text-red-700">{submitError}</p>}
            {notice && (
              <p role="status" className="mt-3 text-sm text-gray-700">
                {notice} <Link to="/stories" className="text-blue-700 underline">Browse stories</Link>
              </p>
            )}
          </form>
        )}
      </main>
    </>
  );
}
