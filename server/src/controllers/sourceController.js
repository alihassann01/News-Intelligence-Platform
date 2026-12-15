const NewsSource = require('../models/NewsSource');
const { readBody } = require('../middleware/validateRequest');
const { ValidationError, NotFoundError } = require('../utils/errors');
const parseHttpUrl = require('../utils/parseHttpUrl');

const serializeSource = (source) => ({
  id: source.id,
  name: source.name,
  type: source.type,
  url: source.url,
  credibilityScore: source.credibilityScore,
  originGroup: source.originGroup ?? null,
  isActive: source.isActive
});

function sourceSettings({ credibilityScore, originGroup, isActive }) {
  const settings = {};
  if (credibilityScore !== undefined) {
    if (!Number.isFinite(credibilityScore) || credibilityScore < 0 || credibilityScore > 1) {
      throw new ValidationError('Credibility score must be between 0 and 1');
    }
    settings.credibilityScore = credibilityScore;
  }

  if (originGroup !== undefined) {
    if (originGroup !== null &&
        (typeof originGroup !== 'string' || !originGroup.trim() || originGroup.trim().length > 100)) {
      throw new ValidationError('Origin group must be null or a string of 1 to 100 characters');
    }
    settings.originGroup = originGroup === null ? null : originGroup.trim();
  }

  if (isActive !== undefined) {
    if (typeof isActive !== 'boolean') throw new ValidationError('isActive must be a boolean');
    settings.isActive = isActive;
  }

  return settings;
}

exports.getSources = async (req, res) => {
  const sources = await NewsSource.find().sort({ name: 1 });
  res.json({ sources: sources.map(serializeSource) });
};

exports.createSource = async (req, res) => {
  const { name, type, url, ...fields } = readBody(req);
  if (typeof name !== 'string' || !name.trim() || name.trim().length > 100 || !['RSS', 'API', 'Manual'].includes(type)) {
    throw new ValidationError('Enter a name of 1 to 100 characters and a type of RSS, API or Manual');
  }

  if (type !== 'Manual' && !url) {
    throw new ValidationError('URL is required for RSS and API sources');
  }
  if (url !== undefined && !parseHttpUrl(url)) {
    throw new ValidationError('Enter an HTTP or HTTPS URL without credentials');
  }

  const settings = sourceSettings(fields);
  const existing = await NewsSource.exists({ name: name.trim() });
  if (existing) {
    return res.status(409).json({
      error: 'DuplicateKeyError',
      message: 'A source with that name already exists'
    });
  }

  const source = await NewsSource.create({ name: name.trim(), type, url: url?.trim(), ...settings });
  res.status(201).json({ source: serializeSource(source) });
};

exports.updateSource = async (req, res) => {
  const settings = sourceSettings(readBody(req));
  if (Object.keys(settings).length === 0) {
    throw new ValidationError('Provide credibilityScore, originGroup or isActive');
  }

  const source = await NewsSource.findByIdAndUpdate(
    req.params.id,
    { $set: settings },
    { returnDocument: 'after', runValidators: true }
  );
  if (!source) throw new NotFoundError('Source not found');
  res.json({ source: serializeSource(source) });
};
