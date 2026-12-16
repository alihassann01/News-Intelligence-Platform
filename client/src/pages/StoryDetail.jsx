import { useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import Navigation from '../components/Navigation';
import ResourceError from '../components/ResourceError';
import { getStory } from '../api/stories';
import { getStoryClaims } from '../api/claims';
import { useAuth } from '../context/useAuth';
import FollowButton from '../components/FollowButton';
import { useLiveUpdates } from '../context/useLiveUpdates';
import ClaimPanel from '../components/ClaimPanel';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage, externalArticleUrl, formatDateTime } from '../utils/presentation';

export default function StoryDetail() {
  const { id } = useParams();
  return <StoryView key={id} id={id} />;
}

function StoryView({ id }) {
  const load = useCallback((signal) => getStory(id, signal), [id]);
  const { catchup, stories } = useLiveUpdates();
  const revision = catchup + ':' + (stories.get(id) ?? '');
  const { data, loading, error, reload } = useApiResource(load, revision);
  const story = data?.story?.id === id ? data.story : null;
  const timeline = story?.timeline ?? [];
  const { user } = useAuth();
  const loadClaims = useCallback((signal) => getStoryClaims(id, signal), [id]);
  const claims = useApiResource(loadClaims, revision);

  return (
    <>
      <Navigation />
      <main className="container mx-auto max-w-4xl p-4 sm:p-8">
        <Link to="/stories" className="mb-4 inline-block text-sm text-blue-600 hover:underline">
          Back to stories
        </Link>

        {loading && !story && <p role="status">Loading story...</p>}
        {!loading && error && <ResourceError message={apiMessage(error, 'Could not load this story.')} onRetry={reload} />}
        {story && (
          <>
            <h1 className="text-3xl font-bold">{story.title}</h1>
            <p className="mt-2 text-sm text-gray-600">
              Updated {formatDateTime(story.lastActivityAt ?? story.firstSeenAt)}
            </p>
            <p className="mt-1 text-sm text-gray-600">
              {story.articles.length} article{story.articles.length !== 1 ? 's' : ''} and{' '}
              {story.claimCount} claim{story.claimCount !== 1 ? 's' : ''}
            </p>

            {user.role !== 'Admin' && <FollowButton kind="story" target={id} />}

            <h2 className="mb-3 mt-8 text-xl font-semibold">Article timeline</h2>
            {timeline.length === 0 && <p className="text-gray-600">No articles linked to this story yet.</p>}
            <ol className="space-y-4 border-l-2 border-blue-200 pl-4">
              {timeline.map((entry) => {
                const sourceUrl = externalArticleUrl(entry.url);
                const revision = entry.kind === 'revision';
                const excerpt = entry.excerpt?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
                return (
                  <li key={entry.id} id={'version-' + entry.id} className="scroll-mt-4 rounded border bg-white p-4 target:border-blue-500">
                    <p className="text-sm font-medium text-gray-600">
                      {revision ? 'Source revision ' + entry.versionNumber : 'Original report'}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold">{entry.title}</h3>
                    <p className="mt-1 text-sm text-gray-600">
                      {entry.source?.name || 'Source unavailable'} &middot; {formatDateTime(entry.occurredAt)}
                    </p>
                    {revision && entry.publishedDate && (
                      <p className="mt-1 text-sm text-gray-600">Source publication time {formatDateTime(entry.publishedDate)}</p>
                    )}
                    {claims.data?.corrections?.filter(({ current }) => current.articleVersionId === entry.id)
                      .map(({ previous, current }) => (
                        <p key={current.id} className="mt-2 text-sm text-blue-800">
                          Source correction: {previous.excerpt} &rarr; {current.excerpt}
                        </p>
                      ))}
                    {excerpt && <p className="mt-3 break-words text-gray-700">{excerpt}</p>}
                    <div className="mt-3 flex flex-wrap gap-4 text-sm">
                      {entry.previousEntryId && (
                        <a href={'#version-' + entry.previousEntryId} className="text-blue-700 underline">View previous version</a>
                      )}
                      {sourceUrl && (
                        <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-700 underline">Open source article</a>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            {claims.loading && !claims.data && <p role="status" className="mt-4">Loading claims...</p>}
            {!claims.loading && claims.error && <ResourceError message={apiMessage(claims.error, 'Could not load claims.')} onRetry={claims.reload} />}
            {claims.data && <ClaimPanel storyId={id} evidence={claims.data}
              role={user.role} onSaved={claims.reload} />}
          </>
        )}
      </main>
    </>
  );
}

StoryView.propTypes = { id: PropTypes.string.isRequired };
