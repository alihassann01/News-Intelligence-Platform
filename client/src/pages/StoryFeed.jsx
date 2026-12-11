import { useState, useEffect, useCallback } from 'react';
import Navigation from '../components/Navigation';
import StoryCard from '../components/StoryCard';
import { getStories } from '../api/stories';

function useDebounce(value, delay) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}

function StoryFeed() {
  const [stories, setStories] = useState([]);
  const [pagination, setPagination] = useState({ currentPage: 1, totalPages: 1, totalItems: 0 });
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const debouncedSearch = useDebounce(search, 300);

  const fetchStories = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await getStories(page, debouncedSearch);
      setStories(res.data.stories);
      setPagination(res.data.pagination);
    } catch {
      setError('Could not load stories. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch]);

  useEffect(() => {
    fetchStories();
  }, [fetchStories]);

  // Reset to page 1 when search changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  return (
    <>
      <Navigation />
      <div className="container mx-auto p-8">
        <h1 className="text-3xl font-bold mb-6">Breaking Stories</h1>

        {/* Search */}
        <input
          type="text"
          placeholder="Search stories…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full border rounded px-4 py-2 mb-6 focus:outline-none focus:ring-2 focus:ring-blue-400"
        />

        {/* States */}
        {loading && (
          <div className="flex justify-center py-16">
            <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {!loading && error && (
          <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded">
            {error}
          </div>
        )}

        {!loading && !error && stories.length === 0 && (
          <p className="text-gray-500">No stories found.</p>
        )}

        {!loading && !error && stories.length > 0 && (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {stories.map((story) => (
                <StoryCard key={story.id} story={story} />
              ))}
            </div>

            {/* Pagination */}
            <div className="flex items-center justify-between mt-8">
              <button
                onClick={() => setPage((p) => p - 1)}
                disabled={page <= 1}
                className="px-4 py-2 border rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                ← Previous
              </button>
              <span className="text-sm text-gray-600">
                Page {pagination.currentPage} of {pagination.totalPages}
                <span className="ml-2 text-gray-400">({pagination.totalItems} total)</span>
              </span>
              <button
                onClick={() => setPage((p) => p + 1)}
                disabled={page >= pagination.totalPages}
                className="px-4 py-2 border rounded hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Next →
              </button>
            </div>
          </>
        )}
      </div>
    </>
  );
}

export default StoryFeed;
