const Claim = require('../models/Claim');
const { readEvidence } = require('../services/storyEvidence');
const { readBody } = require('../middleware/validateRequest');
const Story = require('../models/Story');
const { NotFoundError, ValidationError } = require('../utils/errors');
const { flagClaim } = require('../services/claimFlagging');
const { verdictScores, isTarget, reviewEvidence, relatedReviewEvidence, recordVerdict } = require('../services/claimReview');
const parseHttpUrl = require('../utils/parseHttpUrl');

// GET /api/stories/:id/claims
exports.getStoryClaims = async (req, res, next) => {
  try {
    const story = await Story.findById(req.params.id);
    if (!story) throw new NotFoundError('Story not found');

    const [claims, rawEvidence] = await Promise.all([
      Claim.find({ story: story._id }).populate('verdictBy', 'name').sort({ createdAt: -1 }),
      readEvidence(story._id)
    ]);
    const evidence = await reviewEvidence(story._id, rawEvidence);
    const observationsByClaim = new Map();
    for (const observation of evidence.observations) {
      const entries = observationsByClaim.get(observation.claimId) ?? [];
      entries.push(observation);
      observationsByClaim.set(observation.claimId, entries);
    }

    const { groups, comparisons, corrections, pending } = evidence;
    const relatedComparisons = await relatedReviewEvidence(story, groups);
    res.status(200).json({
      groups, comparisons, corrections, pending, relatedComparisons,
      claims: claims.map((c) => ({
        id: c._id.toString(),
        text: c.text,
        credibilityScore: c.credibilityScore,
        flagCount: c.flagCount,
        verdict: c.verdict || 'Unverified',
        verdictBy: c.verdictBy ? { id: c.verdictBy._id.toString(), name: c.verdictBy.name } : null,
        conflicts: c.conflicts.map((id) => id.toString()),
        articles: c.articles.map((id) => id.toString()),
        observations: observationsByClaim.get(c.id) ?? []
      }))
    });
  } catch (err) {
    next(err);
  }
};

exports.flagClaim = async (req, res) => {
  const { reason } = readBody(req);
  if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500) {
    throw new ValidationError('Reason must contain 1 to 500 characters');
  }

  const flagCount = await flagClaim(req.params.id, req.user._id, reason.trim());
  res.json({ message: 'Claim flagged successfully', flagCount });
};

exports.setVerdict = async (req, res) => {
  const { valueId, verdict, note, evidenceUrl, expectedVersion } = readBody(req);
  if (typeof verdict !== 'string' || !Object.hasOwn(verdictScores, verdict)) {
    throw new ValidationError('Verdict must be Verified, Disputed, or Debunked');
  }
  if (!isTarget(valueId) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 0) {
    throw new ValidationError('A value ID and its current review version are required');
  }
  if (typeof note !== 'string' || !note.trim() || note.trim().length > 1000 || !parseHttpUrl(evidenceUrl)) {
    throw new ValidationError('Provide an HTTP or HTTPS evidence URL and a note of 1 to 1000 characters');
  }

  const review = await recordVerdict({
    claimId: req.params.id, valueId, decision: verdict, note: note.trim(), evidenceUrl: evidenceUrl.trim(),
    reviewer: req.user._id, expectedVersion
  });
  res.json({ valueId, review });
};
