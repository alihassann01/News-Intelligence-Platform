const ClaimObservation = require('../models/ClaimObservation');
const Story = require('../models/Story');
const { MATCH_WINDOW_MS } = require('../config/storyRules');
const { compareObservations, contextFor, normalize } = require('./claimComparison');

async function readObservations(filter, session = null) {
  const rows = await ClaimObservation.find(filter)
    .select('story claim article articleVersion source excerpt origin entity measurements referenceDates createdAt')
    .populate({ path: 'source', select: 'name originGroup credibilityScore', ordered: !!session })
    .populate({ path: 'articleVersion', select: 'publishedDate createdAt number' })
    .sort({ createdAt: 1, _id: 1 }).session(session).lean();

  return rows.map((row) => ({
    storyId: String(row.story),
    id: String(row._id),
    claimId: String(row.claim),
    articleId: String(row.article),
    articleVersionId: String(row.articleVersion?._id ?? row.articleVersion),
    source: row.source ? {
      id: String(row.source._id), name: row.source.name,
      originGroup: row.source.originGroup ?? null, credibilityScore: row.source.credibilityScore
    } : null,
    excerpt: row.excerpt, origin: row.origin, entity: row.entity,
    measurements: row.measurements, referenceDates: row.referenceDates,
    publishedAt: row.articleVersion?.publishedDate?.toISOString() ?? null,
    versionNumber: row.articleVersion?.number,
    recordedAt: (row.articleVersion?.createdAt ?? row.createdAt).toISOString()
  }));
}

async function readEvidence(storyId, session = null) {
  const rows = await readObservations({ story: storyId }, session);
  const observations = rows.map(({ storyId: _storyId, ...row }) => row);
  return { observations, ...compareObservations(String(storyId), observations) };
}

async function readQueueComparisons() {
  const rows = await readObservations({
    'measurements.0': { $exists: true }, 'measurements.1': { $exists: false },
    'referenceDates.0': { $exists: true }, 'referenceDates.1': { $exists: false }
  });
  const stories = new Map();
  for (const { storyId, ...row } of rows) {
    if (!stories.has(storyId)) stories.set(storyId, []);
    stories.get(storyId).push(row);
  }
  return [...stories].flatMap(([storyId, observations]) =>
    compareObservations(storyId, observations).comparisons.map((comparison) => ({ ...comparison, storyId })));
}

const comparisonKey = ({ subject, metric, date, unit }) => JSON.stringify([subject, metric, date, unit]);
const genericSubject = /^(?:(?:local|regional|national|state|federal|city|district|county) )?(?:officials|authorities|police|government|council|ministry|agency|researchers|sources|spokesperson)$/;

function corroboratingReports(value) {
  const ids = new Set(value.supportingObservationIds);
  return value.observations.filter(({ id, publishedAt }) => ids.has(id) && publishedAt);
}

function areIndependentAndRecent(left, right) {
  const origin = normalize(left.source.originGroup);
  const otherOrigin = normalize(right.source.originGroup);
  return origin !== otherOrigin &&
    Math.abs(Date.parse(left.publishedAt) - Date.parse(right.publishedAt)) <= MATCH_WINDOW_MS;
}

async function readRelatedComparisons(storyId, groups) {
  const local = groups.filter(({ subject, values }) =>
    !genericSubject.test(subject) && values.some((value) => corroboratingReports(value).length > 0));
  if (!local.length) return [];
  const byKey = new Map(local.map((group) => [comparisonKey(group), group]));
  const rows = await readObservations({
    story: { $ne: storyId },
    referenceDates: { $in: [...new Set(local.map(({ date }) => date))] },
    'measurements.unit': { $in: [...new Set(local.map(({ unit }) => unit))] }
  });
  const candidates = new Map();
  for (const { storyId: otherId, ...row } of rows) {
    const context = contextFor(row);
    if (!context || !byKey.has(comparisonKey({ ...context, unit: context.measurement.unit }))) continue;
    if (!candidates.has(otherId)) candidates.set(otherId, []);
    candidates.get(otherId).push(row);
  }

  const pairs = [];
  for (const [otherId, observations] of candidates) {
    for (const group of compareObservations(otherId, observations).groups) {
      const ownGroup = byKey.get(comparisonKey(group));
      for (const own of ownGroup.values) {
        const left = corroboratingReports(own);
        if (!left.length) continue;
        for (const other of group.values) {
          if (own.value === other.value) continue;
          const right = corroboratingReports(other);
          if (!left.some((a) => right.some((b) => areIndependentAndRecent(a, b)))) continue;
          pairs.push({
            id: [own.id, other.id].sort().join(':'),
            subject: group.subject, metric: group.metric, date: group.date, unit: group.unit,
            local: { storyId: String(storyId), value: own },
            related: { storyId: otherId, value: other }
          });
        }
      }
    }
  }

  const storyIds = [...new Set(pairs.map(({ related }) => related.storyId))];
  if (!storyIds.length) return [];
  const stories = await Story.find({ _id: { $in: storyIds } }).select('title').lean();
  const titles = new Map(stories.map(({ _id, title }) => [String(_id), title]));
  return pairs.filter(({ related }) => titles.has(related.storyId)).map((pair) => ({
    ...pair, related: { ...pair.related, storyTitle: titles.get(pair.related.storyId) }
  })).sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

module.exports = { readEvidence, readQueueComparisons, readRelatedComparisons };
