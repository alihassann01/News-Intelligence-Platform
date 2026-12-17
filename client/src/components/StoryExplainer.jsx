import { useCallback, useState } from 'react';
import PropTypes from 'prop-types';
import { getExplainer, publishExplainer, researchExplainer, saveExplainer } from '../api/stories';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage, externalArticleUrl } from '../utils/presentation';
import ResourceError from './ResourceError';

const sections = [
  ['summary', 'What happened'], ['causes', 'Causes and background'],
  ['timeline', 'How it unfolded'], ['impacts', 'Impacts']
];

export default function StoryExplainer({ storyId, canReview, revision, openEditor }) {
  const load = useCallback((signal) => getExplainer(storyId, signal), [storyId]);
  const { data, error, reload } = useApiResource(load, revision);
  const [suggestion, setSuggestion] = useState(null);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [failure, setFailure] = useState(null);

  async function generate(event) {
    const editor = event.currentTarget.form;
    if ([...new FormData(editor).values()].some((value) => String(value).trim()) &&
        !window.confirm('Replace the text in this editor with the AI suggestion? Saved drafts will stay as they are.')) return;
    setBusy(true);
    setFailure(null);
    setFeedback(null);
    try {
      const { data: generated } = await researchExplainer(storyId);
      setSuggestion((previous) => ({ sections: generated.sections, id: (previous?.id ?? 0) + 1 }));
      setFeedback('Gemini filled all four sections from the available reports. Check the cited sources before publishing.');
    } catch (error) {
      setFailure(apiMessage(error, 'Could not generate an explainer draft.'));
    } finally {
      setBusy(false);
    }
  }

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const content = Object.fromEntries(sections.map(([key]) => [
      key, { text: fields.get(key), url: fields.get(key + '-url') }
    ]));
    const publishing = event.nativeEvent.submitter.value === 'publish';
    setBusy(true);
    setFailure(null);
    setFeedback(null);
    try {
      const { data: saved } = await saveExplainer(storyId, content);
      if (publishing) await publishExplainer(storyId, saved.draft.version);
      setFeedback(publishing ? 'Explainer published.' : 'Draft saved privately.');
      setSuggestion(null);
      reload();
    } catch (error) {
      setFailure(apiMessage(error, 'Could not save the explainer.'));
    } finally {
      setBusy(false);
    }
  }

  if (error) return <ResourceError message={apiMessage(error, 'Could not load the explainer.')} onRetry={reload} />;
  if (!data || (!data.published && !canReview)) return null;
  return (
    <section className="story-section" aria-labelledby="explainer-heading">
      <h2 id="explainer-heading" className="editorial-section-title">Story explainer</h2>
      {data.published && <div className="editorial-panel grid gap-4">
        {sections.map(([key, label]) => {
          const section = data.published.sections[key];
          const url = externalArticleUrl(section.url);
          return <div key={key}>
            <h3 className="font-semibold">{label}</h3>
            <p className="whitespace-pre-line break-words">{section.text}</p>
            {url && <a href={url} target="_blank" rel="noreferrer" className="editorial-link">Source</a>}
          </div>;
        })}
      </div>}
      {canReview && (
        <details open={openEditor || undefined} className="editorial-panel mt-3">
          <summary className="cursor-pointer font-semibold">Draft or review explainer</summary>
          <p className="editorial-muted my-2 text-sm">Cite evidence for every section. If a cause or impact is uncertain, say what the available evidence establishes.</p>
          <form onSubmit={submit} className="grid gap-4" key={suggestion ? 'ai-' + suggestion.id : (data.draft?.version ?? 0)}>
            <button type="button" className="editorial-outline justify-self-start" onClick={generate} disabled={busy}>
              {busy ? 'Working...' : 'Draft with Gemini'}
            </button>
            {sections.map(([key, label]) => <fieldset key={key} className="grid gap-2" disabled={busy}>
              <label className="block font-medium">{label}
                <textarea name={key} defaultValue={suggestion?.sections[key]?.text ?? data.draft?.sections[key]?.text} required maxLength={3000} className="editorial-field" />
              </label>
              <label className="block text-sm">Source URL for {label.toLowerCase()}
                <input name={key + '-url'} type="url" defaultValue={suggestion?.sections[key]?.url ?? data.draft?.sections[key]?.url}
                  required maxLength={2048} className="editorial-field" />
              </label>
              {(suggestion ?? data.draft) && <a href={externalArticleUrl((suggestion ?? data.draft).sections[key].url)} target="_blank"
                rel="noreferrer" className="editorial-link text-sm">Open suggested source</a>}
            </fieldset>)}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="editorial-outline" disabled={busy}>Save draft</button>
              <button type="submit" value="publish" className="editorial-button" disabled={busy}>Publish explainer</button>
            </div>
          </form>
          {feedback && <p role="status" className="mt-2">{feedback}</p>}
          {failure && <p role="alert" className="mt-2 text-red-700">{failure}</p>}
        </details>
      )}
    </section>
  );
}
StoryExplainer.propTypes = { storyId: PropTypes.string.isRequired, revision: PropTypes.string, openEditor: PropTypes.bool, canReview: PropTypes.bool.isRequired };
