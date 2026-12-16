const mongoose = require('mongoose');
const Article = require('../models/Article');
const ArticleVersion = require('../models/ArticleVersion');
const Claim = require('../models/Claim');
const ClaimObservation = require('../models/ClaimObservation');
const NewsSource = require('../models/NewsSource');
const Story = require('../models/Story');
const parseHttpUrl = require('../utils/parseHttpUrl');
const { getCanonicalUrl, backfillArticle } = require('./articlePersistence');
const { prepareStoryAssignment } = require('./storyGrouper');

async function inspectLegacyData() {
  // Native reads expose legacy values without coercing invalid types.
  const sourceIds = new Set();
  const storyIds = new Set();
  const storyOwners = new Map();
  const canonicalUrls = new Set();
  const articleOwners = new Map();
  const revisions = new Map();
  const unprocessedEvidence = new Set();
  const candidates = [];
  const counts = {
    articles: 0, sourceRatingsInvalid: 0, canonicalCollisions: 0, invalidArticles: 0,
    invalidStoryLinks: 0, inconsistentVersions: 0, invalidClaimLinks: 0, legacyVerdicts: 0,
    missingCanonicalUrls: 0, missingVersions: 0, unprocessedArticleVersions: 0, missingStoryLinks: 0, storyClaimCountsOutOfSync: 0
  };

  for await (const source of NewsSource.collection.find({}, { projection: { credibilityScore: 1 } })) {
    sourceIds.add(String(source._id));
    if (source.credibilityScore !== undefined &&
        (!Number.isFinite(source.credibilityScore) || source.credibilityScore < 0 || source.credibilityScore > 1)) {
      counts.sourceRatingsInvalid++;
    }
  }
  const expectedClaimCounts = new Map();
  for await (const story of Story.collection.find({}, { projection: { articles: 1, claimCount: 1 } })) {
    const id = String(story._id);
    storyIds.add(id);
    expectedClaimCounts.set(id, story.claimCount ?? 0);
    if (story.articles !== undefined && !Array.isArray(story.articles)) {
      counts.invalidStoryLinks++;
      continue;
    }
    for (const articleId of story.articles ?? []) {
      const key = String(articleId);
      if (storyOwners.has(key)) counts.invalidStoryLinks++;
      storyOwners.set(key, id);
    }
  }
  const actualClaimCounts = new Map();
  for await (const version of ArticleVersion.collection.aggregate([
    { $group: {
      _id: '$article', count: { $sum: 1 }, latest: { $max: '$number' },
      unprocessed: { $sum: { $cond: [{ $eq: ['$evidenceSchemaVersion', 1] }, 0, 1] } }
    } }
  ])) {
    if (version.latest !== version.count) counts.inconsistentVersions++;
    revisions.set(String(version._id), version.latest);
    counts.unprocessedArticleVersions += version.unprocessed;
    if (version.unprocessed) unprocessedEvidence.add(String(version._id));
  }

  for await (const row of Article.collection.find({}, {
    projection: { title: 1, url: 1, canonicalUrl: 1, story: 1, source: 1,
      revisionNumber: 1, content: 1, publishedDate: 1, createdAt: 1 }
  }).sort({ _id: 1 })) {
    counts.articles++;
    const key = String(row._id);
    const url = parseHttpUrl(row.url) ? getCanonicalUrl(row.url) : null;
    const story = row.story ? String(row.story) : null;
    const owner = storyOwners.get(key);
    if (!mongoose.isObjectIdOrHexString(row._id) || !url || !sourceIds.has(String(row.source)) ||
        typeof row.title !== 'string' || !row.title.trim() ||
        (row.content != null && typeof row.content !== 'string') ||
        (row.publishedDate != null && !(row.publishedDate instanceof Date)) ||
        (row.createdAt != null && !(row.createdAt instanceof Date)) ||
        (!story && !owner && !row.publishedDate && !row.createdAt) ||
        (row.canonicalUrl != null && row.canonicalUrl !== url)) counts.invalidArticles++;
    if (url) {
      if (canonicalUrls.has(url)) counts.canonicalCollisions++;
      canonicalUrls.add(url);
    }
    if (story && (!storyIds.has(story) || (owner && owner !== story))) counts.invalidStoryLinks++;
    if ((revisions.get(key) ?? 0) !== (row.revisionNumber ?? 0)) counts.inconsistentVersions++;
    revisions.delete(key);
    articleOwners.set(key, story ?? owner);
    storyOwners.delete(key);

    if (!row.canonicalUrl) counts.missingCanonicalUrls++;
    if (!row.revisionNumber) counts.missingVersions++;
    if (!story || !owner) counts.missingStoryLinks++;
    if (!row.canonicalUrl || !row.revisionNumber || !story || !owner || unprocessedEvidence.has(key)) candidates.push(row._id);
  }
  counts.invalidStoryLinks += storyOwners.size;
  counts.inconsistentVersions += revisions.size;

  for await (const claim of Claim.collection.find({}, { projection: { story: 1, articles: 1, verdict: 1 } })) {
    const story = String(claim.story);
    actualClaimCounts.set(story, (actualClaimCounts.get(story) ?? 0) + 1);
    if (claim.verdict && claim.verdict !== 'Unverified') counts.legacyVerdicts++;
    if (!storyIds.has(story) || (claim.articles !== undefined && !Array.isArray(claim.articles)) ||
        (claim.articles ?? []).some((id) => articleOwners.get(String(id)) !== story)) counts.invalidClaimLinks++;
  }
  for (const [id, count] of expectedClaimCounts) {
    if (count !== (actualClaimCounts.get(id) ?? 0)) counts.storyClaimCountsOutOfSync++;
  }
  return { counts, candidates };
}

async function migrateLegacyBatch({ apply = false, after, limit = 100 } = {}) {
  const { counts, candidates } = await inspectLegacyData();
  const blockers = ['sourceRatingsInvalid', 'canonicalCollisions', 'invalidArticles',
    'invalidStoryLinks', 'inconsistentVersions', 'invalidClaimLinks'].filter((key) => counts[key] > 0);
  const remaining = candidates.filter((id) => !after || String(id) > after);
  const batch = remaining.slice(0, limit);
  const report = {
    mode: apply ? 'apply' : 'dry-run', counts, blockers, candidates: candidates.length,
    selected: batch.length, migrated: 0, nextAfter: null
  };
  if (!apply || blockers.length || !batch.length) return report;

  const hello = await mongoose.connection.db.command({ hello: 1 });
  if (!hello.setName && hello.msg !== 'isdbgrid') throw new Error('Migration requires a transaction-capable MongoDB deployment');
  // Index creation is permitted only after a clean dry scan of the existing data.
  for (const Model of [Article, ArticleVersion, Claim, ClaimObservation, Story]) {
    await Model.createIndexes();
  }
  await prepareStoryAssignment();

  for (const id of batch) {
    try {
      await mongoose.connection.transaction((session) => backfillArticle(id, session));
    } catch {
      // Resume from nextAfter to retry the failed row after diagnosing the copy.
      return { ...report, failedId: String(id) };
    }
    report.migrated++;
    report.nextAfter = String(id);
  }
  return report;
}

module.exports = { migrateLegacyBatch };
