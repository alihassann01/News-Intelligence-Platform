import { useState } from 'react';
import PropTypes from 'prop-types';
import { createSource, ingestSource, updateSource } from '../api/sources';
import { apiMessage } from '../utils/presentation';

const inputClass = 'rounded border px-3 py-2 font-normal';
const actionClass = 'rounded bg-blue-700 px-4 py-2 text-white hover:bg-blue-800 disabled:opacity-50';

const sourceShape = PropTypes.shape({
  id: PropTypes.string.isRequired,
  name: PropTypes.string.isRequired,
  type: PropTypes.string.isRequired,
  url: PropTypes.string,
  credibilityScore: PropTypes.number,
  originGroup: PropTypes.string,
  isActive: PropTypes.bool.isRequired,
});

const displayRating = (source) => Number(((source?.credibilityScore ?? 0.5) * 100).toFixed(4));

function readSettings(form) {
  return {
    credibilityScore: Number(form.get('rating')) / 100,
    originGroup: form.get('originGroup').trim() || null,
    isActive: form.has('isActive'),
  };
}

function SourceSettings({ source }) {
  return (
    <>
      <label className="grid gap-1 text-sm font-medium">
        Credibility rating (%)
        <input name="rating" type="number" min={0} max={100} step="any" required
          defaultValue={displayRating(source)} className={inputClass} />
      </label>
      <label className="grid gap-1 text-sm font-medium">
        Origin group
        <input name="originGroup" maxLength={100} defaultValue={source?.originGroup ?? ''} className={inputClass} />
      </label>
      <label className="flex items-center gap-2 text-sm font-medium">
        <input name="isActive" type="checkbox" defaultChecked={source?.isActive ?? true} />
        Active
      </label>
    </>
  );
}

SourceSettings.propTypes = { source: sourceShape };

export function CreateSourceForm({ onCreated }) {
  const [type, setType] = useState('RSS');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    const element = event.currentTarget;
    const form = new FormData(element);
    const url = form.get('url')?.trim();
    setBusy(true);
    setError('');
    try {
      await createSource({
        name: form.get('name').trim(),
        type,
        ...(url ? { url } : {}),
        ...readSettings(form),
      });
      element.reset();
      setType('RSS');
      onCreated();
    } catch (err) {
      setError(apiMessage(err, 'Could not create the source.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="rounded-lg border bg-white p-4">
      <h2 className="mb-3 text-lg font-semibold">Add a source</h2>
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm font-medium">
          Source name
          <input name="name" required maxLength={100} className={inputClass} />
        </label>
        <label className="grid gap-1 text-sm font-medium">
          Source type
          <select value={type} onChange={(event) => setType(event.target.value)} className={inputClass}>
            <option value="RSS">RSS</option>
            <option value="API">JSON API</option>
            <option value="Manual">Manual</option>
          </select>
        </label>
        {type !== 'Manual' && (
          <label className="grid gap-1 text-sm font-medium sm:col-span-2">
            Feed URL
            <input name="url" type="url" required maxLength={2048} className={inputClass} />
          </label>
        )}
        <SourceSettings />
        <div className="sm:col-span-2">
          <button type="submit" disabled={busy} className={actionClass}>{busy ? 'Adding source...' : 'Add source'}</button>
        </div>
      </fieldset>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </form>
  );
}

CreateSourceForm.propTypes = { onCreated: PropTypes.func.isRequired };

export function SourceCard({ source, onUpdated, onIngestionFinished }) {
  const [busy, setBusy] = useState('');
  const [saved, setSaved] = useState('');
  const [run, setRun] = useState(null);
  const [error, setError] = useState('');

  const save = async (event) => {
    event.preventDefault();
    const settings = readSettings(new FormData(event.currentTarget));
    const current = {
      credibilityScore: displayRating(source) / 100,
      originGroup: source.originGroup ?? null,
      isActive: source.isActive,
    };
    const changes = Object.fromEntries(Object.entries(settings).filter(([field, value]) => current[field] !== value));
    setError('');
    if (Object.keys(changes).length === 0) {
      setSaved('No changes to save.');
      return;
    }

    setBusy('save');
    setSaved('');
    try {
      await updateSource(source.id, changes);
      setSaved('Source settings saved.');
      onUpdated();
    } catch (err) {
      setError(apiMessage(err, 'Could not save source settings.'));
    } finally {
      setBusy('');
    }
  };

  const ingest = async () => {
    setBusy('run');
    setError('');
    setRun(null);
    try {
      const { data } = await ingestSource(source.id);
      setRun(data.summary);
    } catch (err) {
      setError(apiMessage(err, 'Could not ingest this source.'));
    } finally {
      setBusy('');
      onIngestionFinished();
    }
  };

  return (
    <article className="rounded-lg border bg-white p-4">
      <h3 className="text-lg font-semibold">{source.name}</h3>
      <p className="text-sm text-gray-600">
        {source.type === 'API' ? 'JSON API' : source.type} &middot; {source.isActive ? 'Active' : 'Inactive'}
      </p>
      {source.url && <p className="mt-1 break-all text-sm text-gray-600">{source.url}</p>}

      <form onSubmit={save} className="mt-4">
        <fieldset disabled={Boolean(busy)} className="grid gap-3 sm:grid-cols-2">
          <SourceSettings source={source} />
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <button type="submit" className="rounded border px-4 py-2 hover:bg-gray-100 disabled:opacity-50">
              {busy === 'save' ? 'Saving...' : 'Save settings'}
            </button>
            {source.type !== 'Manual' && (
              <button type="button" onClick={ingest} disabled={!source.isActive || Boolean(busy)} className={actionClass}>
                {busy === 'run' ? 'Ingesting...' : 'Run ingestion'}
              </button>
            )}
          </div>
        </fieldset>
      </form>
      {saved && <p role="status" className="mt-3 text-sm text-green-800">{saved}</p>}
      {busy === 'run' && <p role="status" className="mt-3 text-sm text-gray-600">Ingestion in progress.</p>}
      {run && (
        <p role="status" className="mt-3 text-sm text-gray-700">
          <strong>{run.errors ? 'Completed with errors' : 'Completed'}</strong>
          {' '}&middot; {run.saved} saved, {run.skipped} skipped, {run.errors} errors, {run.claimsExtracted} claims extracted.
        </p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
    </article>
  );
}

SourceCard.propTypes = {
  source: sourceShape.isRequired,
  onUpdated: PropTypes.func.isRequired,
  onIngestionFinished: PropTypes.func.isRequired,
};
