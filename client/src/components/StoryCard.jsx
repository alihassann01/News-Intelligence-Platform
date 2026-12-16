import { Link } from 'react-router-dom';
import PropTypes from 'prop-types';
import { formatDateTime } from '../utils/presentation';

export default function StoryCard({ story, topicLabel }) {
  const { id, title, lastActivityAt, firstSeenAt, articleCount, claimCount } = story;

  return (
    <article className="rounded-lg border bg-white p-5">
      {topicLabel && <p className="mb-1 text-sm font-medium text-gray-600">{topicLabel}</p>}
      <h2 className="mb-2 text-lg font-semibold leading-snug">
        <Link to={'/stories/' + id} className="text-blue-700 hover:underline">{title}</Link>
      </h2>
      <p className="mb-3 text-sm text-gray-600">Updated {formatDateTime(lastActivityAt ?? firstSeenAt)}</p>
      <div className="flex flex-wrap gap-4 text-sm text-gray-600">
        <span>{articleCount} article{articleCount !== 1 ? 's' : ''}</span>
        <span>{claimCount} claim{claimCount !== 1 ? 's' : ''}</span>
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
  }).isRequired,
  topicLabel: PropTypes.string,
};
