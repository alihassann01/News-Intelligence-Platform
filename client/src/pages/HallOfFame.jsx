import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Navigation from '../components/Navigation';
import ResourceError from '../components/ResourceError';
import { useAuth } from '../context/useAuth';
import { useLiveUpdates } from '../context/useLiveUpdates';
import { useApiResource } from '../hooks/useApiResource';
import { getStories } from '../api/stories';
import { apiMessage, externalArticleUrl, formatDateTime } from '../utils/presentation';

const periods = [
  { id: 'day', label: 'Past 24 hours' },
  { id: 'week', label: 'Past week' },
  { id: 'month', label: 'Past month' },
  { id: 'year', label: 'Past year' }
];

export default function HallOfFame() {
  const [params, setParams] = useSearchParams();
  const topic = params.get('topic') ?? '';
  const period = periods.find(({ id }) => id === params.get('period'))?.id ?? 'week';
  const page = Number(params.get('page')) || 1;
  const { user } = useAuth();
  const { feed, catchup } = useLiveUpdates();
  const load = useCallback(async (signal) => {
    const { data } = await getStories(page, '', topic, signal, { sort: 'impact', period });
    return { data: { ...data, topic, period, page } };
  }, [topic, period, page]);
  const { data, error, loading, reload } = useApiResource(load, catchup + ':' + feed);
  const ready = data?.topic === topic && data.period === period && data.page === page;
  const changeFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key !== 'page') next.delete('page');
    setParams(next);
  };

  return (
    <>
      <Navigation />
      <main className="editorial-shell hall-page">
        <header className="hall-intro">
          <div>
            <h1 className="editorial-title">Hall of Fame</h1>
            <p>Critical stories selected for their consequences, reach, and urgency.</p>
          </div>
          <Link to="/stories" className="editorial-outline">Browse all stories <span aria-hidden="true">&rarr;</span></Link>
        </header>

        <div className="hall-filters">
          <label className="grid gap-1 text-sm font-medium">
            Topic
            <select className="editorial-field" value={topic} onChange={(event) => changeFilter('topic', event.target.value)}>
              <option value="">All topics</option>
              {data?.topics.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Story activity
            <select className="editorial-field" value={period} onChange={(event) => changeFilter('period', event.target.value)}>
              {periods.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </div>

        {loading && !ready && <p role="status" className="editorial-empty">Loading critical stories...</p>}
        {error && <ResourceError message={apiMessage(error, 'Could not load Hall of Fame.')} onRetry={reload} />}
        {ready && !error && !data.stories.length && (
          <div className="editorial-empty">
            <p>No reviewed explainers have been published in this topic and time period.</p>
            {user.role === 'Admin' && <Link className="editorial-link" to="/stories">Open a story to assess its impact</Link>}
          </div>
        )}
        {ready && !error && data.stories.length > 0 && (
          <>
            <div className="hall-impact-grid">
              {data.stories.map((story) => {
                const impact = story.impact;
                const evidence = externalArticleUrl(impact.evidenceUrl);
                return (
                  <article className="editorial-panel impact-card" key={story.id}>
                    <p className="editorial-label">{data.topics.find(({ id }) => id === story.topic)?.label}</p>
                    <h2 className="evidence-heading"><Link to={'/stories/' + story.id + '#explainer'} className="editorial-link">{story.title}</Link></h2>
                    <p className="text-sm editorial-muted">Updated {formatDateTime(story.lastActivityAt ?? story.firstSeenAt)}</p>
                    <ul className="impact-factors">
                      <li>{impact.consequence} consequences</li>
                      <li>{impact.reach} reach</li>
                      <li>{impact.urgency} urgency</li>
                    </ul>
                    <h3 className="font-semibold">Why this matters</h3>
                    <p className="break-words">{impact.reason}</p>
                    {evidence && <a href={evidence} target="_blank" rel="noreferrer" className="editorial-link mt-2 inline-block">Review the evidence</a>}
                  </article>
                );
              })}
            </div>
            {data.pagination.totalPages > 1 && (
              <nav aria-label="Hall of Fame pages" className="mt-6 flex flex-wrap items-center justify-between gap-2">
                <button type="button" className="editorial-outline" disabled={page <= 1} onClick={() => changeFilter('page', page - 1)}>Previous</button>
                <span className="editorial-muted text-sm">Page {page} of {data.pagination.totalPages}</span>
                <button type="button" className="editorial-outline" disabled={page >= data.pagination.totalPages} onClick={() => changeFilter('page', page + 1)}>Next</button>
              </nav>
            )}
          </>
        )}
      </main>
    </>
  );
}
