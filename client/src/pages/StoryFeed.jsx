import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import Navigation from '../components/Navigation';
import ResourceError from '../components/ResourceError';
import FollowButton from '../components/FollowButton';
import { useAuth } from '../context/useAuth';
import { useLiveUpdates } from '../context/useLiveUpdates';
import StoryCard from '../components/StoryCard';
import { getStories } from '../api/stories';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage } from '../utils/presentation';

const rankings = [
  { id: 'latest', label: 'Latest', hint: 'Most recently updated first.' },
  { id: 'followed', label: 'Most followed', hint: 'Ranked by current story follows created in the selected period.' },
  { id: 'covered', label: 'Most covered', hint: 'Ranked by how many different publishers reported on each active story.' }
];
const periods = [
  { id: 'all', label: 'All time' },
  { id: 'day', label: 'Past 24 hours' },
  { id: 'week', label: 'Past week' },
  { id: 'month', label: 'Past month' },
  { id: 'year', label: 'Past year' }
];

export default function StoryFeed() {
  const [search, setSearch] = useState('');
  const [params, setParams] = useSearchParams();
  const topic = params.get('topic') ?? '';
  const ranking = rankings.find(({ id }) => id === params.get('sort')) ?? rankings[0];
  const period = periods.some(({ id }) => id === params.get('period')) ? params.get('period') : 'all';
  const [query, setQuery] = useState({ page: 1, search: '' });
  const load = useCallback(
    (signal) => getStories(query.page, query.search, topic, signal, { sort: ranking.id, period }),
    [query, topic, ranking.id, period]
  );
  const { user } = useAuth();
  const { catchup, feed } = useLiveUpdates();
  const { data, error, loading, reload } = useApiResource(load, catchup + ':' + feed);
  const { stories = [], topics = [], pagination } = data ?? {};

  useEffect(() => {
    const timer = setTimeout(() => {
      const term = search.trim();
      setQuery((current) => current.search === term ? current : { ...current, search: term, page: 1 });
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const changeFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'sort' && value !== 'latest' && !next.has('period')) next.set('period', 'week');
    setParams(next);
    setQuery({ search: search.trim(), page: 1 });
  };
  const changePage = (offset) => setQuery((current) => ({ ...current, page: current.page + offset }));

  return (
    <>
      <Navigation />
      <main className="editorial-shell">
        <header className="page-intro feed-intro">
          <div>
            <h1 className="editorial-title">Stories</h1>
            <p className="editorial-muted">{ranking.hint}</p>
          </div>
          <Link className="editorial-outline" to="/notifications">My updates <span aria-hidden="true">&rarr;</span></Link>
        </header>

        <div className="discovery-controls">
          <div role="group" aria-label="Story ranking" className="discovery-modes">
            {rankings.map(({ id, label }) => (
              <button type="button" key={id} aria-pressed={ranking.id === id} onClick={() => changeFilter('sort', id)}>
                {label}
              </button>
            ))}
          </div>
          <label className="discovery-period">
            <span>Story activity</span>
            <select value={period} className="editorial-field" onChange={(event) => changeFilter('period', event.target.value)}>
              {periods.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </div>

        <div className="feed-filters">
          <label className="grid gap-1 text-sm font-medium">
            Search stories
            <input type="search" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)}
              className="editorial-field" placeholder="Search by headline" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Topic
            <select value={topic} onChange={(event) => changeFilter('topic', event.target.value)} className="editorial-field">
              <option value="">All topics</option>
              {topics.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </div>

        {topic && user && user.role !== 'Admin' && <FollowButton key={topic} kind="topic" target={topic} />}

        {loading && !data && <p role="status">Loading stories...</p>}
        {!loading && error && <ResourceError message={apiMessage(error, 'Could not load stories.')} onRetry={reload} />}
        {!loading && !error && stories.length === 0 && (
          <p className="editorial-empty">{query.search || topic || period !== 'all' ? 'No stories match these filters.' : 'No stories have been imported yet.'}</p>
        )}

        {!error && stories.length > 0 && (
          <>
            <div className="story-grid">
              {stories.map((story, index) => (
                <StoryCard key={story.id} story={story} featured={index === 0 && query.page === 1 && !query.search && !topic} topicLabel={topics.find(({ id }) => id === story.topic)?.label} />
              ))}
            </div>

            <nav aria-label="Story pages" className="mt-8 flex flex-wrap items-center justify-between gap-2">
              <button onClick={() => changePage(-1)} disabled={query.page <= 1}
                className="editorial-outline">Previous</button>
              <span className="text-sm text-gray-600">
                Page {pagination.currentPage} of {pagination.totalPages} ({pagination.totalItems} total)
              </span>
              <button onClick={() => changePage(1)} disabled={query.page >= pagination.totalPages}
                className="editorial-outline">Next</button>
            </nav>
          </>
        )}
      </main>
    </>
  );
}
