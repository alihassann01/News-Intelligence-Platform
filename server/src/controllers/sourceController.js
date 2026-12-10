const NewsSource = require('../models/NewsSource');
const { ValidationError, NotFoundError } = require('../utils/errors');

// GET /api/sources  (Admin only)
exports.getSources = async (req, res, next) => {
  try {
    const sources = await NewsSource.find().sort({ name: 1 });

    res.status(200).json({
      sources: sources.map((s) => ({
        id: s._id.toString(),
        name: s.name,
        type: s.type,
        url: s.url,
        credibilityScore: s.credibilityScore,
        isActive: s.isActive
      }))
    });
  } catch (err) {
    next(err);
  }
};

// POST /api/sources  (Admin only)
exports.createSource = async (req, res, next) => {
  try {
    const { name, type, url, credibilityScore } = req.body;

    if (!name || !type) {
      throw new ValidationError('Name and type are required');
    }

    if (type === 'RSS' && !url) {
      throw new ValidationError('URL is required for RSS sources');
    }

    if (credibilityScore !== undefined && (credibilityScore < 0 || credibilityScore > 1)) {
      throw new ValidationError('Credibility score must be between 0 and 1');
    }

    const existing = await NewsSource.findOne({ name });
    if (existing) {
      return res.status(409).json({
        error: 'DuplicateKeyError',
        message: `A source named '${name}' already exists`
      });
    }

    const source = await NewsSource.create({
      name,
      type,
      url,
      credibilityScore
    });

    res.status(201).json({
      source: {
        id: source._id.toString(),
        name: source.name,
        type: source.type,
        url: source.url,
        credibilityScore: source.credibilityScore,
        isActive: source.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};

// PATCH /api/sources/:id  (Admin only) - activate/deactivate
exports.toggleActive = async (req, res, next) => {
  try {
    const { isActive } = req.body;

    if (typeof isActive !== 'boolean') {
      throw new ValidationError('isActive must be a boolean');
    }

    const source = await NewsSource.findByIdAndUpdate(
      req.params.id,
      { isActive },
      { returnDocument: 'after', runValidators: true }
    );

    if (!source) {
      throw new NotFoundError('Source not found');
    }

    res.status(200).json({
      source: {
        id: source._id.toString(),
        name: source.name,
        type: source.type,
        url: source.url,
        credibilityScore: source.credibilityScore,
        isActive: source.isActive
      }
    });
  } catch (err) {
    next(err);
  }
};
