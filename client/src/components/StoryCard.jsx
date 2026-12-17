import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import { formatDateTime } from '../utils/presentation';

export default function StoryCard({ story, topicLabel, featured = false }) {
  const { id, title, lastActivityAt, firstSeenAt, articleCount, claimCount, followerCount, sourceCount } = story;
  return (
    <article className={featured ? 'story-card story-card-featured' : 'story-card'}>
      <div>
        {topicLabel && <p className="editorial-label">{topicLabel}</p>}
        <h2><Link to={'/stories/' + id}>{title}</Link></h2>
      </div>
      <div className="story-card-footer">
        <div>
          {followerCount !== undefined && <p className="ranking-metric">{followerCount} {followerCount === 1 ? 'follower' : 'followers'}</p>}
          {sourceCount !== undefined && <p className="ranking-metric">{sourceCount} {sourceCount === 1 ? 'publisher' : 'publishers'}</p>}
          <p>{articleCount} article{articleCount !== 1 ? 's' : ''} <span aria-hidden="true">&middot;</span>{' '}
            {claimCount} claim{claimCount !== 1 ? 's' : ''}</p>
          <p>Updated {formatDateTime(lastActivityAt ?? firstSeenAt)}</p>
        </div>
        <span aria-hidden="true" className="story-arrow">&rarr;</span>
      </div>
    </article>
  );
}

StoryCard.propTypes = {
  story: PropTypes.shape({
    id: PropTypes.string.isRequired,
    title: PropTypes.string.isRequired,
    lastActivityAt: PropTypes.string,
    firstSeenAt: PropTypes.string,
    articleCount: PropTypes.number.isRequired,
    claimCount: PropTypes.number.isRequired,
    followerCount: PropTypes.number,
    sourceCount: PropTypes.number,
  }).isRequired,
  topicLabel: PropTypes.string,
  featured: PropTypes.bool,
};
