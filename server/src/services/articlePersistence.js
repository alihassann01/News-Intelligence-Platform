const { createHash } = require('node:crypto');
const Article = require('../models/Article');
const ArticleVersion = require('../models/ArticleVersion');
const Claim = require('../models/Claim');
const ClaimObservation = require('../models/ClaimObservation');
const Story = require('../models/Story');
const { readEvidence } = require('./storyEvidence');
const { queueStoryEvent } = require('./notificationOutbox');
const { groupArticle } = require('./storyGrouper');
const { extractObservations, canonicalExcerpt } = require('./claimExtractor');

function getCanonicalUrl(input) {
  const parsed = new URL(input);
  parsed.hash = '';
  return parsed.href;
}

function fingerprint({ title, content }) {
  const normalize = (text) => (text ?? '').trim().replace(/\s+/g, ' ');
  return createHash('sha256').update(JSON.stringify([normalize(title), normalize(content)])).digest('hex');
}

function findArticle(url, session) {
  const canonicalUrl = getCanonicalUrl(url);
  return Article.findOne({
    $or: [{ canonicalUrl }, { url }, { url: canonicalUrl }]
  }).sort({ canonicalUrl: -1, _id: 1 }).session(session ?? null);
}

async function linkClaims(article, version, story, observations, session, existingKeys = new Set()) {
  const existing = await Claim.find({ story: story._id }).session(session);
  let created = 0;

  for (const observation of observations) {
    const text = observation.excerpt;
    const excerptKey = canonicalExcerpt(text);
    if (existingKeys.has(excerptKey)) continue;
    // Reuse exact observations from the same article, including legacy claims.
    let claim = existing.find((candidate) =>
      canonicalExcerpt(candidate.text) === excerptKey && candidate.articles.some((id) => id.equals(article._id))
    );
    if (!claim) {
      claim = await new Claim({
        text, story: story._id, articles: [article._id], articleVersion: version._id
      }).save({ session });
      existing.push(claim);
      created++;
    }

    await new ClaimObservation({
      ...observation, excerptKey, claim: claim._id, story: story._id, article: article._id,
      articleVersion: version._id, source: article.source
    }).save({ session });

  }

  return created;
}

async function appendVersion(article, input, story, session, { historical = false } = {}) {
  const { title, content, publishedDate } = input;
  const number = (article.revisionNumber ?? 0) + 1;
  const newStory = number === 1 && story.articles.length === 0;
  const version = await new ArticleVersion({
    article: article._id, number, title, content, publishedDate, fingerprint: fingerprint(input), evidenceSchemaVersion: 1,
    ...(historical ? { createdAt: article.createdAt ?? article.publishedDate ?? story.firstSeenAt } : {})
  }).save({ session });
  const observations = extractObservations(version);
  let claimsExtracted = 0;
  if (observations.length) {
    const before = historical ? null : await readEvidence(story._id, session);
    claimsExtracted = await linkClaims(article, version, story, observations, session);
    if (before) {
      const after = await readEvidence(story._id, session);
      const existingComparisons = new Set(before.comparisons.map(({ id }) => id));
      if (after.comparisons.some(({ id }) => !existingComparisons.has(id))) {
        await queueStoryEvent(story, 'CLAIM_CONFLICT', 'New conflicting reports in ' + story.title, session);
      }
    }
  }
  const claimCount = await Claim.countDocuments({ story: story._id }).session(session);
  await Story.updateOne({ _id: story._id }, {
    $set: { claimCount },
    $max: { lastActivityAt: version.createdAt, ...(publishedDate ? { latestPublishedAt: publishedDate } : {}) }
  }, { session });
  if (!historical) {
    await queueStoryEvent(story, newStory ? 'NEW_STORY' : 'STORY_UPDATE',
      (newStory ? 'New story: ' : 'New article or revision in ') + story.title, session);
  }
  article.set({ title, content, publishedDate, revisionNumber: number });
  await article.save({ session });
  return claimsExtracted;
}

async function persistArticle(source, input, session) {
  let article = await findArticle(input.url, session);
  if (article && !article.source.equals(source._id)) return null;

  const incomingFingerprint = fingerprint(input);
  if (article?.revisionNumber && await ArticleVersion.exists({
    article: article._id, fingerprint: incomingFingerprint
  }).session(session)) {
    return null;
  }

  if (!article) article = new Article({ ...input, source: source._id });
  article.canonicalUrl ??= getCanonicalUrl(input.url);
  if (article.isNew) await article.save({ session });

  const story = await groupArticle(article, session);
  let created = 0;
  // Older articles may have been saved before story and claim processing finished.
  if (!article.revisionNumber) {
    const originalFingerprint = fingerprint(article);
    created = await appendVersion(article, article, story, session);
    if (originalFingerprint === incomingFingerprint) return created;
  }

  return created + await appendVersion(article, input, story, session);
}

async function backfillArticle(id, session) {
  const article = await Article.findById(id).session(session);
  const story = await groupArticle(article, session);
  article.canonicalUrl = getCanonicalUrl(article.url);

  if (!article.revisionNumber) {
    await appendVersion(article, article, story, session, { historical: true });
  } else {
    const versions = await ArticleVersion.find({ article: id, evidenceSchemaVersion: { $ne: 1 } })
      .sort({ number: 1 }).session(session);
    for (const version of versions) {
      const existingKeys = new Set(await ClaimObservation.distinct('excerptKey', { articleVersion: version._id }).session(session));
      await linkClaims(article, version, story, extractObservations(version), session, existingKeys);
      await ArticleVersion.updateOne({ _id: version._id }, { $set: { evidenceSchemaVersion: 1 } }, { session });
    }
    const claimCount = await Claim.countDocuments({ story: story._id }).session(session);
    await Story.updateOne({ _id: story._id }, { $set: { claimCount } }, { session });
    await article.save({ session });
  }
}

module.exports = { getCanonicalUrl, findArticle, persistArticle, backfillArticle };
