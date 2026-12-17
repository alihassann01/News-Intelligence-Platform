const router = require('express').Router({ mergeParams: true });
const Story = require('../models/Story');
const { rateLimit } = require('express-rate-limit');
const { researchExplainer, loadEvidence } = require('../services/explainerResearch');
const { authenticate, authorize } = require('../middleware/auth');
const { validateId, readBody } = require('../middleware/validateRequest');
const parseHttpUrl = require('../utils/parseHttpUrl');
const { NotFoundError, ConflictError, ValidationError } = require('../utils/errors');

const sections = ['summary', 'causes', 'timeline', 'impacts'];
router.use(authenticate, validateId);

router.get('/', async (req, res) => {
  const story = await Story.findById(req.params.id).select('explainerDraft publishedExplainer').lean();
  if (!story) throw new NotFoundError('Story not found');
  res.set('Cache-Control', 'no-store').json({
    published: story.publishedExplainer ?? null,
    ...(req.user.role === 'Fact-Checker' ? { draft: story.explainerDraft ?? null } : {})
  });
});

router.put('/', authorize('Fact-Checker'), async (req, res) => {
  const body = readBody(req);
  const draft = { sections: {} };
  for (const key of sections) {
    const { text, url } = body.sections?.[key] ?? {};
    if (typeof text !== 'string' || !text.trim() || text.trim().length > 3000 || !parseHttpUrl(url)) {
      throw new ValidationError('Each section needs up to 3,000 characters and an HTTP(S) source URL');
    }
    draft.sections[key] = { text: text.trim(), url: url.trim() };
  }
  const story = await Story.findOneAndUpdate({ _id: req.params.id }, {
    $set: { 'explainerDraft.sections': draft.sections },
    $inc: { 'explainerDraft.version': 1 }
  }, { returnDocument: 'after', timestamps: false }).select('explainerDraft').lean();
  if (!story) throw new NotFoundError('Story not found');
  res.json({ draft: story.explainerDraft });
});

const researchLimit = rateLimit({
  windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  message: { error: 'RateLimitError', message: 'The hourly AI research limit was reached' }
});
router.post('/research', authorize('Fact-Checker'), researchLimit, async (req, res) => {
  const story = await Story.findById(req.params.id).select('title firstSeenAt').lean();
  if (!story) throw new NotFoundError('Story not found');
  const evidence = await loadEvidence(story._id);
  if (!evidence.length) throw new ValidationError('This story needs an article with a valid source URL');
  const draft = await researchExplainer({ title: story.title, firstSeenAt: story.firstSeenAt }, evidence);
  res.set('Cache-Control', 'no-store').json({ sections: draft });
});

router.post('/publish', authorize('Fact-Checker'), async (req, res) => {
  const { version } = readBody(req);
  if (!Number.isSafeInteger(version) || version < 1) throw new ValidationError('Select a saved draft version');
  const story = await Story.findOneAndUpdate({
    _id: req.params.id, 'explainerDraft.version': version
  }, [{
    $set: { publishedExplainer: {
      sections: '$explainerDraft.sections', version: '$explainerDraft.version', publishedAt: '$$NOW'
    } }
  }], { returnDocument: 'after', timestamps: false, updatePipeline: true }).select('publishedExplainer').lean();
  if (!story) throw new ConflictError('The draft changed or is missing. Reload before publishing.');
  res.json({ published: story.publishedExplainer });
});

module.exports = router;
