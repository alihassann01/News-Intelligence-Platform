import { useCallback, useEffect, useState } from 'react';
import Navigation from '../components/Navigation';
import ResourceError from '../components/ResourceError';
import FollowButton from '../components/FollowButton';
import { useAuth } from '../context/useAuth';
import { useLiveUpdates } from '../context/useLiveUpdates';
import StoryCard from '../components/StoryCard';
import { getStories } from '../api/stories';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage } from '../utils/presentation';

export default function StoryFeed() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({ page: 1, search: '', topic: '' });
  const load = useCallback(
    (signal) => getStories(query.page, query.search, query.topic, signal),
    [query]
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

  const changeTopic = (event) => setQuery({ search: search.trim(), topic: event.target.value, page: 1 });
  const changePage = (offset) => setQuery((current) => ({ ...current, page: current.page + offset }));

  return (
    <>
      <Navigation />
      <main className="container mx-auto p-4 sm:p-8">
        <h1 className="text-3xl font-bold">Breaking Stories</h1>
        <p className="mt-1 text-sm text-gray-600">Most recently updated first</p>

        <div className="my-5 grid gap-3 sm:grid-cols-[2fr_1fr]">
          <label className="grid gap-1 text-sm font-medium">
            Search stories
            <input type="search" maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)}
              className="rounded border px-3 py-2 font-normal" />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Topic
            <select value={query.topic} onChange={changeTopic} className="rounded border bg-white px-3 py-2 font-normal">
              <option value="">All topics</option>
              {topics.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
        </div>

        {query.topic && user.role !== 'Admin' && <FollowButton key={query.topic} kind="topic" target={query.topic} />}

        {loading && !data && <p role="status">Loading stories...</p>}
        {!loading && error && <ResourceError message={apiMessage(error, 'Could not load stories.')} onRetry={reload} />}
        {!loading && !error && stories.length === 0 && (
          <p className="text-gray-600">{query.search || query.topic ? 'No stories match these filters.' : 'No stories have been imported yet.'}</p>
        )}

        {!error && stories.length > 0 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stories.map((story) => (
                <StoryCard key={story.id} story={story} topicLabel={topics.find(({ id }) => id === story.topic)?.label} />
              ))}
            </div>

            <nav aria-label="Story pages" className="mt-8 flex flex-wrap items-center justify-between gap-2">
              <button onClick={() => changePage(-1)} disabled={query.page <= 1}
                className="rounded border px-4 py-2 hover:bg-gray-100 disabled:opacity-40">Previous</button>
              <span className="text-sm text-gray-600">
                Page {pagination.currentPage} of {pagination.totalPages} ({pagination.totalItems} total)
              </span>
              <button onClick={() => changePage(1)} disabled={query.page >= pagination.totalPages}
                className="rounded border px-4 py-2 hover:bg-gray-100 disabled:opacity-40">Next</button>
            </nav>
          </>
        )}
      </main>
    </>
  );
}
