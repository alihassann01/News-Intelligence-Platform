const { createHash } = require('node:crypto');
const Article = require('../models/Article');
const ArticleVersion = require('../models/ArticleVersion');
const Claim = require('../models/Claim');
const ClaimObservation = require('../models/ClaimObservation');
const Story = require('../models/Story');
const { groupArticle } = require('./storyGrouper');
const { extractObservations, canonicalExcerpt } = require('./claimExtractor');
const { findConflicts } = require('./conflictDetector');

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

async function linkClaims(article, version, story, session) {
  const existing = await Claim.find({ story: story._id }).session(session);
  let created = 0;

  for (const observation of extractObservations(version)) {
    const text = observation.excerpt;
    const excerptKey = canonicalExcerpt(text);
    // Reuse exact observations from the same article, including legacy claims.
    let claim = existing.find((candidate) =>
      canonicalExcerpt(candidate.text) === excerptKey && candidate.articles.some((id) => id.equals(article._id))
    );
    const candidates = claim ? existing.filter((candidate) => !candidate._id.equals(claim._id)) : existing;
    const conflicts = findConflicts(text, candidates);

    if (claim) {
      if (conflicts.length) {
        await Claim.updateOne({ _id: claim._id }, { $addToSet: { conflicts: { $each: conflicts } } }, { session });
      }
    } else {
      claim = await new Claim({
        text, story: story._id, articles: [article._id], articleVersion: version._id, conflicts
      }).save({ session });
      existing.push(claim);
      created++;
    }

    await new ClaimObservation({
      ...observation, excerptKey, claim: claim._id, story: story._id, article: article._id,
      articleVersion: version._id, source: article.source
    }).save({ session });

    if (conflicts.length) {
      await Claim.updateMany(
        { _id: { $in: conflicts } },
        { $addToSet: { conflicts: claim._id } },
        { session }
      );
    }
  }

  return created;
}

async function appendVersion(article, input, story, session) {
  const { title, content, publishedDate } = input;
  const number = (article.revisionNumber ?? 0) + 1;
  const version = await new ArticleVersion({
    article: article._id, number, title, content, publishedDate, fingerprint: fingerprint(input)
  }).save({ session });
  const claimsExtracted = await linkClaims(article, version, story, session);
  const claimCount = await Claim.countDocuments({ story: story._id }).session(session);
  await Story.updateOne({ _id: story._id }, {
    $set: { claimCount },
    $max: { lastActivityAt: version.createdAt, ...(publishedDate ? { latestPublishedAt: publishedDate } : {}) }
  }, { session });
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

module.exports = { findArticle, persistArticle };
