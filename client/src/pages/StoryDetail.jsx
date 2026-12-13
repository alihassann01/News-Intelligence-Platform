import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import Navigation from '../components/Navigation';
import ClaimCard from '../components/ClaimCard';
import { getStory } from '../api/stories';
import { getStoryClaims } from '../api/claims';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric'
  });
}

function StoryDetail() {
  const { id } = useParams();
  const [story, setStory] = useState(null);
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [claimsLoading, setClaimsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    setLoading(true);
    setError('');
    getStory(id)
      .then((res) => setStory(res.data.story))
      .catch((err) => {
        if (err.response?.status === 404) {
          setError('Story not found.');
        } else {
          setError('Could not load story. Please try again.');
        }
      })
      .finally(() => setLoading(false));

    setClaimsLoading(true);
    getStoryClaims(id)
      .then((res) => setClaims(res.data.claims))
      .catch(() => setClaims([]))
      .finally(() => setClaimsLoading(false));
  }, [id]);

  return (
    <>
      <Navigation />
      <div className="container mx-auto p-8">

        <Link to="/stories" className="text-blue-600 hover:underline text-sm mb-6 inline-block">
          ← Back to Stories
        </Link>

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

        {!loading && !error && story && (
          <>
            <h1 className="text-3xl font-bold mb-2">{story.title}</h1>
            <p className="text-sm text-gray-500 mb-8">
              First seen {formatDate(story.firstSeenAt)} ·{' '}
              {story.articles.length} article{story.articles.length !== 1 ? 's' : ''} ·{' '}
              {story.claimCount} claim{story.claimCount !== 1 ? 's' : ''}
            </p>

            {/* Articles */}
            <h2 className="text-xl font-semibold mb-4">Articles</h2>
            {story.articles.length === 0 ? (
              <p className="text-gray-500 mb-8">No articles linked to this story yet.</p>
            ) : (
              <div className="space-y-3 mb-10">
                {story.articles.map((article) => (
                  <div key={article.id} className="border rounded-lg p-4 bg-white hover:shadow-sm transition-shadow">
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-700 font-medium hover:underline"
                    >
                      {article.title}
                    </a>
                    <div className="flex gap-4 mt-1 text-sm text-gray-500">
                      {article.source?.name && <span>📡 {article.source.name}</span>}
                      {article.source?.credibilityScore !== undefined && (
                        <span>Credibility: {Math.round(article.source.credibilityScore * 100)}%</span>
                      )}
                      {article.publishedDate && <span>{formatDate(article.publishedDate)}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Claims */}
            <h2 className="text-xl font-semibold mb-4">Claims</h2>
            {claimsLoading && (
              <div className="flex justify-center py-8">
                <div className="w-6 h-6 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
            {!claimsLoading && claims.length === 0 && (
              <p className="text-gray-500">No claims extracted for this story yet.</p>
            )}
            {!claimsLoading && claims.length > 0 && (
              <div className="space-y-3">
                {claims.map((claim) => (
                  <ClaimCard key={claim.id} claim={claim} showVerdictControls={false} />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </>
  );
}

export default StoryDetail;
