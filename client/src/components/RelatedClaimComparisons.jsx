import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { ReviewHistory } from './ClaimReviews';

const reportShape = PropTypes.shape({
  storyId: PropTypes.string.isRequired,
  storyTitle: PropTypes.string.isRequired,
  value: PropTypes.shape({
    value: PropTypes.string.isRequired,
    observations: PropTypes.arrayOf(PropTypes.object).isRequired,
    history: PropTypes.arrayOf(PropTypes.object).isRequired,
    score: PropTypes.shape({ effective: PropTypes.number }).isRequired,
  }).isRequired,
});

function RelatedReport({ report, unit }) {
  const { value, storyId, storyTitle } = report;
  return (
    <div className="evidence-value">
      <Link to={'/stories/' + storyId + '/claims'} className="editorial-link text-sm">{storyTitle}</Link>
      <p className="claim-number mt-2">{value.value} <span>{unit}</span></p>
      <p className={value.history[0]?.decision === 'Verified' ? 'verdict-status verified-status' : 'verdict-status'}>
        {value.history[0]?.decision ?? 'Unreviewed'}
      </p>
      <p className="editorial-muted text-sm">Effective score {value.score.effective ?? 'Unscored'}</p>
      <ul className="mt-3 grid gap-2 text-sm">
        {value.observations.map((row) => (
          <li key={row.id}>
            <p className="font-semibold">{row.source?.name || 'Source unavailable'}</p>
            <p className="break-words">{row.excerpt}</p>
            <Link className="editorial-link" to={'/stories/' + storyId + '#version-' + row.articleVersionId}>Article version</Link>
          </li>
        ))}
      </ul>
      <ReviewHistory history={value.history} />
    </div>
  );
}
RelatedReport.propTypes = { report: reportShape.isRequired, unit: PropTypes.string.isRequired };

export default function RelatedClaimComparisons({ comparisons }) {
  if (!comparisons.length) return null;

  return (
    <section aria-labelledby="related-claims-heading" className="grid gap-3">
      <h2 id="related-claims-heading" className="editorial-section-title">Conflicting reports in related stories</h2>
      {comparisons.map((pair) => (
        <article key={pair.id} className="evidence-group">
          <header className="comparison-group-heading">
            <div>
              <h3 className="evidence-heading capitalize">{pair.subject} &middot; {pair.metric}</h3>
              <p className="mb-3 text-sm editorial-muted">Reference date {pair.date}</p>
            </div>
            <span className="comparison-badge">Possible conflict</span>
          </header>
          <div className="grid items-start gap-3 sm:grid-cols-2">
            <RelatedReport report={pair.local} unit={pair.unit} />
            <RelatedReport report={pair.related} unit={pair.unit} />
          </div>
        </article>
      ))}
    </section>
  );
}
RelatedClaimComparisons.propTypes = {
  comparisons: PropTypes.arrayOf(PropTypes.shape({
    id: PropTypes.string.isRequired,
    subject: PropTypes.string.isRequired,
    metric: PropTypes.string.isRequired,
    date: PropTypes.string.isRequired,
    unit: PropTypes.string.isRequired,
    local: reportShape.isRequired,
    related: reportShape.isRequired,
  })).isRequired,
};
