import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import RelatedClaimComparisons from './RelatedClaimComparisons';
import { formatDateTime } from '../utils/presentation';
import { ComparisonForm, FlagForm, ReviewHistory, VerdictForm } from './ClaimReviews';

export default function ClaimPanel({ storyId, evidence, role, onSaved, selected, dedicated = false }) {
  const reviewer = role === 'Fact-Checker';
  const canFlag = reviewer || role === 'Reader';
  const { claims, groups, comparisons, corrections = [], pending = [], relatedComparisons = [] } = evidence;
  const active = selected?.type === 'comparison' ? comparisons.find(({ id }) => id === selected.id) : null;
  const relevantGroups = groups.filter((group) => {
    if (active) return group.id === active.groupId;
    if (selected?.type === 'flag') {
      return group.values.some((value) => value.observations.some(({ claimId }) => claimId === selected.claimId));
    }
    return true;
  });
  const groupClaims = dedicated ? new Set(groups.flatMap(({ values }) =>
    values.flatMap(({ observations }) => observations.map(({ claimId }) => claimId)))) : new Set();
  const individualClaims = claims.filter(({ id }) =>
    selected?.type === 'flag' ? id === selected.claimId : !groupClaims.has(id));
  return (
    <section className={dedicated ? 'claim-panel claim-panel-dedicated' : 'claim-panel'}>
      {!dedicated && <h2 className="editorial-section-title">Claim comparison</h2>}
      {dedicated && <RelatedClaimComparisons comparisons={relatedComparisons} />}
      {dedicated && relatedComparisons.length > 0 && <h2 className="editorial-section-title">Claims in this story</h2>}
      {!claims.length && <p>No claims recorded yet.</p>}
      {!!pending.length && <p className="text-sm text-gray-600">{pending.length} observations need more context before comparison.</p>}
      {relevantGroups.map((group) => {
        const related = comparisons.filter((item) => item.groupId === group.id && (!active || item.id === active.id));
        return (
          <article key={group.id} className="evidence-group">
            <header className="comparison-group-heading">
              <div>
                <h3 className="evidence-heading capitalize">{group.subject} &middot; {group.metric}</h3>
                <p className="mb-3 text-sm editorial-muted">Reference date {group.date}</p>
              </div>
              {related.some((item) => !item.history.length) && <span className="comparison-badge">Possible conflict</span>}
            </header>
            <div className="grid items-start gap-3 sm:grid-cols-2">
              {group.values.filter((value) => !active || active.valueIds.includes(value.id)).map((value) => {
                const review = value.history?.[0];
                const claimId = selected?.type === 'flag'
                  ? value.observations.find(({ claimId }) => claimId === selected.claimId)?.claimId
                  : value.observations[0]?.claimId;
                const valueCorrections = corrections.filter(({ current }) => current.valueId === value.id);
                const flagTargets = dedicated && canFlag ? [...new Map(value.observations.map((row) => [row.claimId, row])).values()] : [];
                return (
                  <div key={value.id} className="evidence-value">
                    {dedicated && <p className="editorial-label comparison-sources">
                      {[...new Set(value.observations.map((row) => row.source?.name || 'Source unavailable'))].join(' / ')}
                    </p>}
                    <p className="claim-number">{value.value} <span>{group.unit}</span></p>
                    <p className={review?.decision === 'Verified' ? 'verdict-status verified-status' : 'verdict-status'}>{review?.decision ?? 'Unreviewed'}</p>
                    <p className="text-sm">Automatic support {value.score.automatic ?? 'Unscored'} - Effective score {value.score.effective ?? 'Unscored'}</p>
                    <details className="score-breakdown">
                      <summary>Score breakdown</summary>
                      <dl>
                        <div><dt>Independent origins</dt><dd>{value.score.independentOrigins}</dd></div>
                        <div><dt>Mean source rating</dt><dd>{value.score.meanReliability == null ? 'Unavailable' : Math.round(value.score.meanReliability) + '/100'}</dd></div>
                        {Number.isFinite(value.score.corroboration) &&
                          <div><dt>Corroboration</dt><dd>{value.score.corroboration.toFixed(1)}/100</dd></div>}
                      </dl>
                    </details>
                    {valueCorrections.map(({ previous, current }) => (
                      <div key={current.id} className="correction-note">
                        <p>{current.source?.name || 'Source'} revised its report {formatDateTime(current.recordedAt)}.</p>
                        <p className="text-sm">Previous report: {previous.excerpt}</p>
                        <Link className="editorial-link text-sm" to={'/stories/' + storyId + '#version-' + previous.articleVersionId}>
                          View previous article version
                        </Link>
                      </div>
                    ))}
                    <ul className="mt-2 space-y-2 text-sm">
                      {value.observations.map((row) => (
                        <li key={row.id}>
                          <p className="font-medium">{row.source?.name || 'Source unavailable'}</p>
                          {!row.source?.originGroup && <p className="text-gray-600">Independent origin unknown</p>}
                          <p className="break-words">{row.excerpt}</p>
                          <Link to={'/stories/' + storyId + '#version-' + row.articleVersionId} className="editorial-link">Article version</Link>
                        </li>
                      ))}
                    </ul>
                    <ReviewHistory history={value.history} />
                    {flagTargets.map((row) => (
                      <FlagForm key={row.claimId} claimId={row.claimId} onSaved={onSaved}
                        label={flagTargets.length > 1 ? 'Flag ' + (row.source?.name || 'this source') : 'Flag this claim'} />
                    ))}
                    {reviewer && claimId && <VerdictForm claimId={claimId} valueId={value.id}
                      version={review?.version ?? 0} onSaved={onSaved} />}
                  </div>
                );
              })}
            </div>
            {related.map((item) => (
              <div className="conflict-note" key={item.id}>
                <p className="font-medium">{item.history[0]?.decision ?? 'Candidate conflict'}</p>
                <p className="text-sm">{group.values.filter(({ id }) => item.valueIds.includes(id))
                  .map(({ value }) => value + ' ' + group.unit).join(' vs. ')}</p>
                <ReviewHistory history={item.history} />
                {reviewer && <ComparisonForm storyId={storyId} comparisonId={item.id}
                  version={item.history[0]?.version ?? 0} onSaved={onSaved} />}
              </div>
            ))}
          </article>
        );
      })}

      {selected?.type === 'flag' && !relevantGroups.length && (
        <p className="text-sm text-gray-600">This flag has no comparable value available for a verdict.</p>
      )}
      {!active && !!individualClaims.length && (
        <div className="space-y-2">
          <h3 className="font-semibold">Individual claims</h3>
          {individualClaims.map((claim) => (
            <article className="claim-entry" key={claim.id}>
              <p className="break-words">{claim.text}</p>
              <p className="text-sm text-gray-600">{claim.flagCount} flags</p>
              {canFlag && !selected && <FlagForm claimId={claim.id} onSaved={onSaved} />}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
ClaimPanel.propTypes = {
  storyId: PropTypes.string.isRequired,
  evidence: PropTypes.shape({
    claims: PropTypes.arrayOf(PropTypes.object).isRequired,
    groups: PropTypes.arrayOf(PropTypes.object).isRequired,
    comparisons: PropTypes.arrayOf(PropTypes.object).isRequired,
    pending: PropTypes.arrayOf(PropTypes.string),
    corrections: PropTypes.arrayOf(PropTypes.object),
    relatedComparisons: PropTypes.arrayOf(PropTypes.object),
  }).isRequired,
  role: PropTypes.string.isRequired,
  onSaved: PropTypes.func.isRequired,
  dedicated: PropTypes.bool,
  selected: PropTypes.shape({ type: PropTypes.string, id: PropTypes.string, claimId: PropTypes.string }),
};
