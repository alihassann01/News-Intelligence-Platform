import { useCallback, useEffect, useRef } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import Navigation from '../components/Navigation';
import ResourceError from '../components/ResourceError';
import { getStory } from '../api/stories';
import { getStoryClaims } from '../api/claims';
import { useAuth } from '../context/useAuth';
import ImpactAssessment from '../components/ImpactAssessment';
import StoryExplainer from '../components/StoryExplainer';
import FollowButton from '../components/FollowButton';
import { useLiveUpdates } from '../context/useLiveUpdates';
import ClaimPanel from '../components/ClaimPanel';
import { useApiResource } from '../hooks/useApiResource';
import { apiMessage, externalArticleUrl, formatDateTime } from '../utils/presentation';

export default function StoryDetail({ comparisonPage = false }) {
  const { id } = useParams();
  return <StoryView key={id + ':' + comparisonPage} id={id} comparisonPage={comparisonPage} />;
}

StoryDetail.propTypes = { comparisonPage: PropTypes.bool };

function StoryView({ id, comparisonPage }) {
  const load = useCallback((signal) => getStory(id, signal), [id]);
  const { catchup, stories, feed } = useLiveUpdates();
  const { user } = useAuth();
  const revision = [catchup, stories.get(id), user?.id, user?.role].join(':');
  const { data, loading, error, reload } = useApiResource(load, revision);
  const story = data?.story?.id === id ? data.story : null;
  const timeline = story?.timeline ?? [];
  const loadClaims = useCallback((signal) => getStoryClaims(id, signal), [id]);
  const claims = useApiResource(loadClaims, comparisonPage ? catchup + ':' + feed : revision);
  const { hash, key } = useLocation();
  const storyPath = '/stories/' + id;
  const visitedAnchor = useRef(null);

  useEffect(() => {
    if (!hash || visitedAnchor.current === key) return;
    if (hash === '#claims' && !claims.data && !claims.error) return;
    const target = document.getElementById(hash.slice(1));
    if (!target) return;
    target.scrollIntoView({ block: 'start' });
    visitedAnchor.current = key;
  }, [hash, key, story, claims.data, claims.error]);

  return (
    <>
      <Navigation />
      <main className={comparisonPage ? "editorial-shell comparison-page" : "editorial-shell story-detail"}>
        <Link to={comparisonPage ? storyPath + '#timeline' : '/stories'} className="editorial-back">
          <span aria-hidden="true">&larr;</span> {comparisonPage ? 'Story timeline' : 'All stories'}
        </Link>

        {loading && !story && <p role="status">Loading story...</p>}
        {!loading && error && <ResourceError message={apiMessage(error, 'Could not load this story.')} onRetry={reload} />}
        {story && (
          <>
            <header className="story-heading">
              <h1 className="editorial-title">{comparisonPage ? 'Claim comparison' : story.title}</h1>
              <p className="mt-2 editorial-muted">
                {comparisonPage ? story.title : 'Updated ' + formatDateTime(story.lastActivityAt ?? story.firstSeenAt)}
              </p>
              <p className="mt-1 text-sm text-gray-600">
                {story.articles.length} article{story.articles.length !== 1 ? 's' : ''} and{' '}
                {story.claimCount} claim{story.claimCount !== 1 ? 's' : ''}
              </p>

              {!comparisonPage && user && user.role !== 'Admin' && <FollowButton kind="story" target={id} />}
              {!comparisonPage && user?.role === 'Admin' && <ImpactAssessment storyId={id} impact={story.impact} suggestion={story.impactSuggestion} onChange={reload} />}
            </header>

            <nav aria-label="Story sections" className="story-section-nav">
              <Link to={storyPath + '#timeline'}>Timeline <span>{timeline.length}</span></Link>
              <Link to={storyPath + '/claims'} aria-current={comparisonPage ? 'page' : undefined}>
                Claim comparison <span>{story.claimCount}</span>
              </Link>
            </nav>

            {!comparisonPage && user && <div id="explainer"><StoryExplainer storyId={id} canReview={user.role === 'Fact-Checker'}
              revision={revision} openEditor={hash === '#explainer'} /></div>}
            {!comparisonPage && <section id="timeline" className="story-section" aria-labelledby="timeline-heading">
              <h2 id="timeline-heading" className="editorial-section-title">Article timeline</h2>
              {timeline.length === 0 && <p className="text-gray-600">No articles linked to this story yet.</p>}
              <ol className="article-timeline">
                {timeline.map((entry) => {
                  const sourceUrl = externalArticleUrl(entry.url);
                  const revision = entry.kind === 'revision';
                  const excerpt = entry.excerpt?.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
                  const corrections = claims.data?.corrections?.filter(({ current }) => current.articleVersionId === entry.id) ?? [];
                  return (
                    <li key={entry.id} id={'version-' + entry.id} className="timeline-card">
                      <p className="editorial-label">
                        {corrections.length ? 'Source correction' : revision ? 'Source revision ' + entry.versionNumber : 'Original report'}
                      </p>
                      <h3 className="timeline-title">{entry.title}</h3>
                      <p className="mt-1 text-sm text-gray-600">
                        {entry.source?.name || 'Source unavailable'} &middot; {formatDateTime(entry.occurredAt)}
                      </p>
                      {revision && entry.publishedDate && (
                        <p className="mt-1 text-sm text-gray-600">Source publication time {formatDateTime(entry.publishedDate)}</p>
                      )}
                      {corrections.map(({ previous, current }) => (
                          <p key={current.id} className="correction-note">
                            Source correction: {previous.excerpt} &rarr; {current.excerpt}
                          </p>
                        ))}
                      {excerpt && <p className="mt-3 break-words text-gray-700">{excerpt}</p>}
                      <div className="mt-3 flex flex-wrap gap-4 text-sm">
                        {entry.previousEntryId && (
                          <Link to={'#version-' + entry.previousEntryId} className="editorial-link">View previous version</Link>
                        )}
                        {sourceUrl && (
                          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="editorial-link">Open source article</a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>
              <Link to={storyPath + '/claims'} className="editorial-outline mt-4">
                Compare claims <span aria-hidden="true">&rarr;</span>
              </Link>
            </section>}
            <section id="claims" className="story-section" aria-label="Claim comparison">
              {claims.loading && !claims.data && <p role="status" className="mt-4">Loading claims...</p>}
              {!claims.loading && claims.error && <ResourceError message={apiMessage(claims.error, 'Could not load claims.')} onRetry={claims.reload} />}
              {claims.data && <ClaimPanel storyId={id} evidence={claims.data}
                role={user?.role ?? 'Guest'} onSaved={claims.reload} dedicated={comparisonPage} />}
            </section>
          </>
        )}
      </main>
    </>
  );
}

StoryView.propTypes = { id: PropTypes.string.isRequired, comparisonPage: PropTypes.bool.isRequired };
