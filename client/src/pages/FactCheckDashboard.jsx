import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Navigation from '../components/Navigation';
import ClaimCard from '../components/ClaimCard';
import { getStories } from '../api/stories';
import { getStoryClaims } from '../api/claims';
import { useAuth } from '../context/AuthContext';

function FactCheckDashboard() {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();

  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!user) { navigate('/login'); return; }

    const fetchUnverifiedClaims = async () => {
      setLoading(true);
      setError('');
      try {
        // Fetch first page of stories then gather all their claims
        const storiesRes = await getStories(1, '');
        const stories = storiesRes.data.stories;

        const claimArrays = await Promise.all(
          stories.map((s) =>
            getStoryClaims(s.id)
              .then((r) => r.data.claims.map((c) => ({ ...c, storyTitle: s.title, storyId: s.id })))
              .catch(() => [])
          )
        );

        const all = claimArrays.flat();
        // Show unverified first, then others
        const unverified = all.filter((c) => c.verdict === 'Unverified');
        const verified = all.filter((c) => c.verdict !== 'Unverified');
        setClaims([...unverified, ...verified]);
      } catch {
        setError('Could not load claims. Please try again.');
      } finally {
        setLoading(false);
      }
    };

    fetchUnverifiedClaims();
  }, [user, authLoading, navigate]);

  const unverifiedCount = claims.filter((c) => c.verdict === 'Unverified').length;

  return (
    <>
      <Navigation />
      <div className="container mx-auto p-8">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-3xl font-bold">Fact-Check Dashboard</h1>
          {!loading && claims.length > 0 && (
            <span className="text-sm text-gray-500">
              {unverifiedCount} unverified · {claims.length} total
            </span>
          )}
        </div>
        <p className="text-gray-500 text-sm mb-8">
          Review claims extracted from news stories and assign verdicts.
        </p>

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

        {!loading && !error && claims.length === 0 && (
          <p className="text-gray-500">No claims found. Ingest some news sources first.</p>
        )}

        {!loading && !error && claims.length > 0 && (
          <div className="space-y-4">
            {claims.map((claim) => (
              <div key={claim.id}>
                <p className="text-xs text-gray-400 mb-1">
                  Story:{' '}
                  <a href={`/stories/${claim.storyId}`} className="text-blue-500 hover:underline">
                    {claim.storyTitle}
                  </a>
                </p>
                <ClaimCard claim={claim} showVerdictControls={true} />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

export default FactCheckDashboard;
