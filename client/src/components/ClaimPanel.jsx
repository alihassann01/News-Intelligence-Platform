import PropTypes from 'prop-types';
import { ComparisonForm, FlagForm, ReviewHistory, VerdictForm } from './ClaimReviews';

export default function ClaimPanel({ storyId, evidence, role, onSaved, selected }) {
  const reviewer = role === 'Fact-Checker';
  const canFlag = reviewer || role === 'Reader';
  const { claims, groups, comparisons, pending = [] } = evidence;
  const active = selected?.type === 'comparison' ? comparisons.find(({ id }) => id === selected.id) : null;
  const relevantGroups = groups.filter((group) => {
    if (active) return group.id === active.groupId;
    if (selected?.type === 'flag') {
      return group.values.some((value) => value.observations.some(({ claimId }) => claimId === selected.claimId));
    }
    return true;
  });
  const individualClaims = selected?.type === 'flag' ? claims.filter(({ id }) => id === selected.claimId) : claims;
  return (
    <section className="mt-6 space-y-4">
      <h2 className="text-xl font-semibold">Claim comparison</h2>
      {!claims.length && <p>No claims recorded yet.</p>}
      {!!pending.length && <p className="text-sm text-gray-600">{pending.length} observations need more context before comparison.</p>}
      {relevantGroups.map((group) => (
        <article key={group.id} className="rounded border bg-white p-4">
          <h3 className="font-semibold capitalize">{group.subject} - {group.metric}</h3>
          <p className="mb-3 text-sm text-gray-600">Reference date {group.date}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            {group.values.filter((value) => !active || active.valueIds.includes(value.id)).map((value) => {
              const review = value.history?.[0];
              const claimId = selected?.type === 'flag'
                ? value.observations.find(({ claimId }) => claimId === selected.claimId)?.claimId
                : value.observations[0]?.claimId;
              return (
                <div key={value.id} className="rounded border bg-gray-50 p-3">
                  <p className="text-lg font-semibold">{value.value} {group.unit}</p>
                  <p className="text-sm">{review?.decision ?? 'Unreviewed'}</p>
                  <p className="text-sm">Automatic support {value.score.automatic ?? 'Unscored'} - Effective score {value.score.effective ?? 'Unscored'}</p>
                  <p className="text-sm text-gray-600">{value.score.independentOrigins} independent origins
                    {value.score.meanReliability !== null && (' - Mean source rating ' + Math.round(value.score.meanReliability))}
                  </p>
                  <ul className="mt-2 space-y-2 text-sm">
                    {value.observations.map((row) => (
                      <li key={row.id}>
                        <p className="font-medium">{row.source?.name || 'Source unavailable'}</p>
                        {!row.source?.originGroup && <p className="text-gray-600">Independent origin unknown</p>}
                        <p className="break-words">{row.excerpt}</p>
                        <a href={'/stories/' + storyId + '#version-' + row.articleVersionId} className="text-blue-700 underline">Article version</a>
                      </li>
                    ))}
                  </ul>
                  <ReviewHistory history={value.history} />
                  {reviewer && claimId && <VerdictForm claimId={claimId} valueId={value.id}
                    version={review?.version ?? 0} onSaved={onSaved} />}
                </div>
              );
            })}
          </div>
          {comparisons.filter((item) => item.groupId === group.id && (!active || item.id === active.id)).map((item) => (
            <div className="mt-3 rounded border border-amber-300 p-3" key={item.id}>
              <p className="font-medium">{item.history[0]?.decision ?? 'Candidate conflict'}</p>
              <p className="text-sm">{group.values.filter(({ id }) => item.valueIds.includes(id))
                .map(({ value }) => value + ' ' + group.unit).join(' vs. ')}</p>
              <ReviewHistory history={item.history} />
              {reviewer && <ComparisonForm storyId={storyId} comparisonId={item.id}
                version={item.history[0]?.version ?? 0} onSaved={onSaved} />}
            </div>
          ))}
        </article>
      ))}

      {selected?.type === 'flag' && !relevantGroups.length && (
        <p className="text-sm text-gray-600">This flag has no comparable value available for a verdict.</p>
      )}
      {!active && !!individualClaims.length && (
        <div className="space-y-2">
          <h3 className="font-semibold">Individual claims</h3>
          {individualClaims.map((claim) => (
            <article className="rounded border p-3" key={claim.id}>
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
  }).isRequired,
  role: PropTypes.string.isRequired,
  onSaved: PropTypes.func.isRequired,
  selected: PropTypes.shape({ type: PropTypes.string, id: PropTypes.string, claimId: PropTypes.string }),
};
