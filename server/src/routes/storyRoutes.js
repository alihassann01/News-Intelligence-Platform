const router = require('express').Router();
const { validateId, readBody } = require('../middleware/validateRequest');
const { authenticate, authenticateIfPresent, authorize } = require('../middleware/auth');
const { getStories, getStory } = require('../controllers/storyController');
const { getStoryClaims } = require('../controllers/claimController');

const { assessImpact, clearImpact, buildAssessment } = require('../services/storyImpact');
const { rateLimit } = require('express-rate-limit');
const Story = require('../models/Story');
const { loadEvidence, suggestImpact } = require('../services/explainerResearch');
const { NotFoundError, ValidationError, ExternalServiceError } = require('../utils/errors');

router.get('/', (req, res, next) => {
  const checkSession = req.query.sort === 'impact' ? authenticate : authenticateIfPresent;
  return checkSession(req, res, next);
}, getStories);
router.get('/:id', authenticateIfPresent, validateId, getStory);
router.get('/:id/claims', authenticateIfPresent, validateId, getStoryClaims);
router.use('/:id/explainer', require('./storyExplainerRoutes'));

const previewLimit = rateLimit({
  windowMs: 3600000, limit: 5, standardHeaders: 'draft-8', legacyHeaders: false,
  keyGenerator: (req) => String(req.user._id),
  message: { error: 'RateLimitError', message: 'Five impact requests per hour allowed. Try later or assess manually.' }
});

router.post('/:id/impact/preview', authenticate, authorize('Admin'), validateId, previewLimit, async (req, res) => {
  const story = await Story.findById(req.params.id).select('title firstSeenAt').lean();
  if (!story) throw new NotFoundError('Story not found');
  const evidence = await loadEvidence(story._id);
  if (!evidence.length) throw new ValidationError('This story needs an article with a valid source URL');
  try {
    const { consequence, reach, urgency, reason, evidenceUrl } =
      buildAssessment(null, await suggestImpact(story, evidence));
    res.set('Cache-Control', 'no-store').json({ draft: { consequence, reach, urgency, reason, evidenceUrl } });
  } catch (error) {
    if (!(error instanceof ValidationError || error instanceof ExternalServiceError)) throw error;
    res.status(502).json({ error: 'ExternalServiceError',
      message: 'Could not get a valid cited assessment from Gemini. Retry or assess manually.' });
  }
});

router.put('/:id/impact', authenticate, authorize('Admin'), validateId, async (req, res) => {
  res.json({ impact: await assessImpact(req.params.id, req.user._id, readBody(req)) });
});
router.delete('/:id/impact', authenticate, authorize('Admin'), validateId, async (req, res) => {
  await clearImpact(req.params.id);
  res.sendStatus(204);
});

module.exports = router;
