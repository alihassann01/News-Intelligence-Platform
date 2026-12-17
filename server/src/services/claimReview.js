const mongoose = require('mongoose');
const OutboxEvent = require('../models/OutboxEvent');
const { DEFAULT_TOPIC } = require('../config/storyRules');
const { queueStoryEvent } = require('./notificationOutbox');
const ClaimReview = require('../models/ClaimReview');
const Claim = require('../models/Claim');
const ClaimFlag = require('../models/ClaimFlag');
const Story = require('../models/Story');
const { readEvidence, readQueueComparisons, readRelatedComparisons } = require('./storyEvidence');
const { NotFoundError, ConflictError, ValidationError } = require('../utils/errors');

const verdictScores = { Verified: 100, Disputed: 40, Debunked: 0 };
const targetPattern = /^[a-f0-9]{32}$/;
const isTarget = (value) => typeof value === 'string' && targetPattern.test(value);

function serializeReview(row) {
  return {
    version: row.version, decision: row.decision, note: row.note, evidenceUrl: row.evidenceUrl,
    reviewer: { id: String(row.reviewer?._id ?? row.reviewer), name: row.reviewer?.name },
    reviewedAt: row.createdAt
  };
}

async function historyForStory(storyId) {
  const rows = await ClaimReview.find({ story: storyId }).populate('reviewer', 'name')
    .sort({ version: -1, _id: -1 }).lean();
  const histories = new Map();
  for (const row of rows) {
    const key = row.kind + ':' + row.target;
    if (!histories.has(key)) histories.set(key, []);
    histories.get(key).push(serializeReview(row));
  }
  return histories;
}

async function reviewEvidence(storyId, evidence) {
  const histories = await historyForStory(storyId);
  return {
    ...evidence,
    groups: evidence.groups.map((group) => ({
      ...group,
      values: group.values.map((value) => applyVerdictHistory(value, histories.get('verdict:' + value.id) ?? []))
    })),
    comparisons: evidence.comparisons.map((comparison) => ({
      ...comparison,
      history: histories.get('comparison:' + comparison.id) ?? []
    }))
  };
}

function applyVerdictHistory(value, history) {
  return {
    ...value, history,
    score: { ...value.score, effective: verdictScores[history[0]?.decision] ?? value.score.automatic }
  };
}

async function relatedReviewEvidence(story, groups) {
  const pairs = await readRelatedComparisons(story._id, groups);
  const ids = [...new Set(pairs.map(({ related }) => related.value.id))];
  if (!ids.length) return pairs;

  const rows = await ClaimReview.find({ kind: 'verdict', target: { $in: ids } }).populate('reviewer', 'name')
    .sort({ version: -1, _id: -1 }).lean();
  const histories = new Map();
  for (const row of rows) {
    if (!histories.has(row.target)) histories.set(row.target, []);
    histories.get(row.target).push(serializeReview(row));
  }
  return pairs.map((pair) => ({
    ...pair,
    local: { ...pair.local, storyTitle: story.title },
    related: { ...pair.related, value: applyVerdictHistory(pair.related.value, histories.get(pair.related.value.id) ?? []) }
  }));
}

async function appendReview(fields, expectedVersion) {
  await Promise.all([ClaimReview.init(), OutboxEvent.init()]);
  const { kind, target } = fields;
  const previous = await ClaimReview.findOne({ kind, target }).sort({ version: -1 }).select('version').lean();
  if ((previous?.version ?? 0) !== expectedVersion) {
    throw new ConflictError('This review changed. Reload and try again.');
  }
  try {
    const row = await mongoose.connection.transaction(async (session) => {
      const review = await new ClaimReview({ ...fields, version: expectedVersion + 1 }).save({ session });
      const story = await Story.findById(fields.story).select('title topic').session(session).lean();
      if (!story) throw new NotFoundError('Story not found');
      const type = kind === 'verdict' ? 'CLAIM_VERDICT' : 'CLAIM_CONFLICT';
      const subject = kind === 'verdict' ? ' verdict in ' : ' comparison in ';
      await queueStoryEvent({ ...story, topic: story.topic ?? DEFAULT_TOPIC }, type,
        fields.decision + subject + story.title, session);
      return review;
    });
    await row.populate('reviewer', 'name');
    return serializeReview(row);
  } catch (error) {
    if (error.code === 11000) throw new ConflictError('This review changed. Reload and try again.');
    throw error;
  }
}

async function recordVerdict({ claimId, valueId, decision, note, evidenceUrl, reviewer, expectedVersion }) {
  const claim = await Claim.findById(claimId).select('story').lean();
  if (!claim) throw new NotFoundError('Claim not found');
  const { groups } = await readEvidence(claim.story);
  const value = groups.flatMap((group) => group.values).find((candidate) => candidate.id === valueId);
  if (!value?.observations.some((observation) => observation.claimId === String(claimId))) {
    throw new ValidationError('Select a comparable claim value');
  }

  return appendReview({
    kind: 'verdict', target: valueId, story: claim.story, claim: claim._id, reviewer, decision, note, evidenceUrl
  }, expectedVersion);
}

async function recordComparison({ storyId, comparisonId, decision, note, reviewer, expectedVersion }) {
  const { comparisons } = await readEvidence(storyId);
  if (!comparisons.some(({ id }) => id === comparisonId)) throw new NotFoundError('Comparison not found');
  return appendReview({
    kind: 'comparison', target: comparisonId, story: storyId, reviewer, decision, note
  }, expectedVersion);
}

async function listReviewItems() {
  const [flagged, comparisons, scopedFlags, lastVerdicts, reviewedComparisons] = await Promise.all([
    Claim.find({ flagCount: { $gt: 0 } }).select('story text flags flagCount').lean(),
    readQueueComparisons(),
    ClaimFlag.find().sort({ createdAt: 1 }).select('claim reason createdAt').lean(),
    ClaimReview.aggregate([
      { $match: { kind: 'verdict', claim: { $ne: null } } },
      { $group: { _id: '$claim', reviewedAt: { $max: '$createdAt' } } }
    ]),
    ClaimReview.distinct('target', { kind: 'comparison' })
  ]);
  const reviewed = new Map(lastVerdicts.map(({ _id, reviewedAt }) => [String(_id), reviewedAt]));
  const flags = new Map();
  for (const { claim, ...flag } of scopedFlags) {
    const key = String(claim);
    if (flag.createdAt <= (reviewed.get(key) ?? 0)) continue;
    const pending = flags.get(key) ?? [];
    pending.push(flag);
    flags.set(key, pending);
  }

  const items = [];
  for (const claim of flagged) {
    const key = String(claim._id);
    const pending = flags.get(key) ?? [];
    const legacy = claim.flags.filter((flag) => flag.flaggedAt > (reviewed.get(key) ?? 0));
    const merged = [...legacy.map(({ reason, flaggedAt }) => ({ reason, createdAt: flaggedAt })),
      ...pending].sort((a, b) => a.createdAt - b.createdAt);
    if (merged.length) {
      items.push({ id: key, type: 'flag', storyId: String(claim.story), claimId: key,
        text: claim.text, reason: merged[0].reason, flagCount: merged.length, createdAt: merged[0].createdAt });
    }
  }

  const decided = new Set(reviewedComparisons);
  for (const comparison of comparisons) {
    if (decided.has(comparison.id)) continue;
    items.push({ id: comparison.id, type: 'comparison', storyId: comparison.storyId, createdAt: comparison.createdAt,
      text: comparison.evidence[0]?.excerpt });
  }

  const stories = await Story.find({ _id: { $in: [...new Set(items.map((item) => item.storyId))] } })
    .select('title').lean();
  const titles = new Map(stories.map((story) => [String(story._id), story.title]));
  return items.map((item) => ({ ...item, storyTitle: titles.get(item.storyId) })).sort(
    (a, b) => new Date(a.createdAt) - new Date(b.createdAt) || a.id.localeCompare(b.id)
  );
}

module.exports = { verdictScores, isTarget, reviewEvidence, relatedReviewEvidence, recordVerdict, recordComparison, listReviewItems };
