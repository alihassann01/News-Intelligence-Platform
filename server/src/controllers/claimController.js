const Claim = require('../models/Claim');
const ClaimObservation = require('../models/ClaimObservation');
const { readBody } = require('../middleware/validateRequest');
const Story = require('../models/Story');
const { NotFoundError, ValidationError, RateLimitError } = require('../utils/errors');

const FLAG_DAILY_LIMIT = 5;

// GET /api/stories/:id/claims
exports.getStoryClaims = async (req, res, next) => {
  try {
    const story = await Story.findById(req.params.id);
    if (!story) throw new NotFoundError('Story not found');

    const [claims, observations] = await Promise.all([
      Claim.find({ story: story._id }).populate('verdictBy', 'name').sort({ createdAt: -1 }),
      ClaimObservation.find({ story: story._id })
        .select('claim article articleVersion source excerpt origin entity measurements referenceDates')
        .populate('source', 'name originGroup')
        .sort({ createdAt: 1, _id: 1 }).lean()
    ]);
    const observationsByClaim = new Map();
    for (const observation of observations) {
      const key = String(observation.claim);
      const entries = observationsByClaim.get(key) ?? [];
      entries.push({
        id: String(observation._id),
        articleId: String(observation.article),
        articleVersionId: String(observation.articleVersion),
        source: observation.source ? {
          id: String(observation.source._id),
          name: observation.source.name,
          originGroup: observation.source.originGroup ?? null
        } : null,
        excerpt: observation.excerpt,
        origin: observation.origin,
        entity: observation.entity,
        measurements: observation.measurements,
        referenceDates: observation.referenceDates
      });
      observationsByClaim.set(key, entries);
    }

    res.status(200).json({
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

// POST /api/claims/:id/flag  (Reader — authenticated)
exports.flagClaim = async (req, res, next) => {
  try {
    const { reason } = readBody(req);
    if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500) {
      throw new ValidationError('Reason must contain 1 to 500 characters');
    }

    const claim = await Claim.findById(req.params.id);
    if (!claim) throw new NotFoundError('Claim not found');

    // Rate limit: max FLAG_DAILY_LIMIT flags per user per day
    const since = new Date();
    since.setHours(0, 0, 0, 0);

    // We track flags on the claim document itself — a lightweight approach.
    // For a full audit trail you'd use a separate FlagEvent collection.
    const userFlagsToday = claim.flags
      ? claim.flags.filter(
          (f) =>
            f.user.toString() === req.user._id.toString() &&
            new Date(f.flaggedAt) >= since
        ).length
      : 0;

    if (userFlagsToday >= FLAG_DAILY_LIMIT) {
      throw new RateLimitError(`Daily flag limit reached (${FLAG_DAILY_LIMIT} flags per day)`);
    }

    claim.flagCount += 1;
    if (!claim.flags) claim.flags = [];
    claim.flags.push({ user: req.user._id, flaggedAt: new Date(), reason: reason.trim() });
    await claim.save();

    res.status(200).json({ message: 'Claim flagged successfully', flagCount: claim.flagCount });
  } catch (err) {
    next(err);
  }
};

// POST /api/claims/:id/verdict  (Fact-Checker)
exports.setVerdict = async (req, res, next) => {
  try {
    const { verdict, notes } = readBody(req);
    if (notes !== undefined && (typeof notes !== 'string' || notes.length > 1000)) {
      throw new ValidationError('Notes must be a string with at most 1000 characters');
    }
    const VALID_VERDICTS = ['True', 'False', 'Misleading', 'Unverified'];

    if (!verdict || !VALID_VERDICTS.includes(verdict)) {
      throw new ValidationError(`Verdict must be one of: ${VALID_VERDICTS.join(', ')}`);
    }

    const claim = await Claim.findByIdAndUpdate(
      req.params.id,
      {
        verdict,
        verdictBy: req.user._id,
        ...(notes ? { verdictNotes: notes } : {})
      },
      { returnDocument: 'after', runValidators: true }
    );

    if (!claim) throw new NotFoundError('Claim not found');

    res.status(200).json({
      claim: {
        id: claim._id.toString(),
        verdict: claim.verdict,
        verdictBy: req.user._id.toString(),
        verdictAt: claim.updatedAt
      }
    });
  } catch (err) {
    next(err);
  }
};
