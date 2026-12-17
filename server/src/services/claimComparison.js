const { createHash } = require('node:crypto');

const normalize = (text) => text.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)?.join(' ') ?? '';
const idFor = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 32);
const qualifier = /\b(?:about|around|at least|at most|estimated|roughly|approximately|between|up to|not|never|could|might|may)\b/i;

function contextFor(observation) {
  const { entity, measurements, referenceDates, excerpt } = observation;
  if (!entity || measurements.length !== 1 || referenceDates.length !== 1 || qualifier.test(excerpt)) return null;
  const [measurement] = measurements;
  const [date] = referenceDates;
  const subject = normalize(entity).replace(/^(?:the|a|an) /, '');
  const metric = normalize(excerpt.slice(entity.length)
    .replace(measurement.raw, ' ')
    .replace(date, ' '))
    .split(' ')
    .filter((word) => word && !/^(?:said|says?|confirmed|confirms?|announced|announces?|reported|reports?|found|showed|shows?|that|on|by|were|was|is|are|have|had|has|the|a|an)$/.test(word))
    .join(' ');
  return subject && metric ? { subject, metric, date, measurement } : null;
}

function compareEvidence(a, b) {
  return new Date(a.publishedAt ?? a.recordedAt) - new Date(b.publishedAt ?? b.recordedAt) ||
    new Date(a.recordedAt) - new Date(b.recordedAt) ||
    a.id.localeCompare(b.id);
}

function breakdown(evidence) {
  const rated = evidence.filter(({ source }) => Number.isFinite(source?.credibilityScore));
  const count = evidence.length;
  const support = 100 * Math.min(count, 3) / 3;
  if (!rated.length) return { automatic: null, meanReliability: null, independentOrigins: count, corroboration: support };
  const meanReliability = rated.reduce((sum, row) => sum + row.source.credibilityScore * 100, 0) / rated.length;
  return { automatic: Math.round(0.5 * meanReliability + 0.5 * support), meanReliability, independentOrigins: count, corroboration: support };
}

function compareObservations(storyId, observations) {
  const groups = new Map();
  const pending = [];
  for (const observation of observations) {
    const context = contextFor(observation);
    if (!context) {
      pending.push(observation.id);
      continue;
    }

    // The normalized phrase is an exact metric/context match (token similarity 1.0).
    // Ambiguous paraphrases stay outside automated comparability.
    const { subject, metric, date, measurement } = context;
    const id = idFor(storyId, subject, metric, date, measurement.unit);
    if (!groups.has(id)) {
      groups.set(id, { id, subject, metric, date, unit: measurement.unit, values: new Map(), rows: [] });
    }
    const group = groups.get(id);
    const valueId = idFor(group.id, measurement.value);
    if (!group.values.has(valueId)) {
      group.values.set(valueId, { id: valueId, value: measurement.value, observations: [] });
    }
    group.values.get(valueId).observations.push(observation);
    group.rows.push({ ...observation, valueId });
  }

  const comparisons = [];
  const corrections = [];
  const result = [];
  for (const { rows, values, ...group } of groups.values()) {
    const latest = new Map();
    for (const row of rows.sort(compareEvidence)) {
      const origin = normalize(row.source?.originGroup ?? '');
      // An unidentified publisher can revise its own claim, but earns no corroboration.
      const key = origin ? 'group:' + origin : row.source?.id && 'source:' + row.source.id;
      if (!key) continue;
      const previous = latest.get(key);
      if (previous && previous.valueId !== row.valueId &&
          (new Date(previous.publishedAt ?? previous.recordedAt).getTime() !== new Date(row.publishedAt ?? row.recordedAt).getTime() ||
            (previous.articleId === row.articleId && previous.versionNumber < row.versionNumber))) {
        corrections.push({ groupId: group.id, previous, current: row });
      }
      latest.set(key, row);
    }

    const independent = [...latest].filter(([origin]) => origin.startsWith('group:')).map(([, row]) => row);
    const activeValues = [...new Set(independent.map(({ valueId }) => valueId))].sort();
    for (let i = 0; i < activeValues.length; i++) {
      for (let j = i + 1; j < activeValues.length; j++) {
        const valueIds = [activeValues[i], activeValues[j]];
        const evidence = independent.filter((row) => valueIds.includes(row.valueId));
        comparisons.push({ id: idFor(group.id, ...valueIds), groupId: group.id, valueIds, evidence,
          createdAt: evidence.reduce((last, row) => row.recordedAt > last ? row.recordedAt : last, '') });
      }
    }

    result.push({ ...group, values: [...values.values()].map((value) => {
      const support = independent.filter((row) => row.valueId === value.id);
      return { ...value, score: breakdown(support), supportingObservationIds: support.map(({ id }) => id) };
    }).sort((a, b) => a.id.localeCompare(b.id)) });
  }

  return { groups: result.sort((a, b) => a.id.localeCompare(b.id)), comparisons, corrections, pending };
}

module.exports = { compareObservations, contextFor, normalize };
