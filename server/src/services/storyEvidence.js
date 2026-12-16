const ClaimObservation = require('../models/ClaimObservation');
const { compareObservations } = require('./claimComparison');

async function readEvidence(storyId, session = null) {
  const rows = await ClaimObservation.find({ story: storyId })
    .select('claim article articleVersion source excerpt origin entity measurements referenceDates createdAt')
    .populate({ path: 'source', select: 'name originGroup credibilityScore', ordered: !!session })
    .populate({ path: 'articleVersion', select: 'publishedDate createdAt number' })
    .sort({ createdAt: 1, _id: 1 }).session(session).lean();

  const observations = rows.map((row) => ({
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
  return { observations, ...compareObservations(String(storyId), observations) };
}

module.exports = { readEvidence };
