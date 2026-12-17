const router = require('express').Router();
const { validateId, readBody } = require('../middleware/validateRequest');
const { authenticate, authenticateIfPresent, authorize } = require('../middleware/auth');
const { getStories, getStory } = require('../controllers/storyController');
const { getStoryClaims } = require('../controllers/claimController');

const { assessImpact, clearImpact } = require('../services/storyImpact');

router.get('/', (req, res, next) => {
  const checkSession = req.query.sort === 'impact' ? authenticate : authenticateIfPresent;
  return checkSession(req, res, next);
}, getStories);
router.get('/:id', authenticateIfPresent, validateId, getStory);
router.get('/:id/claims', authenticateIfPresent, validateId, getStoryClaims);
router.use('/:id/explainer', require('./storyExplainerRoutes'));

router.put('/:id/impact', authenticate, authorize('Admin'), validateId, async (req, res) => {
  res.json({ impact: await assessImpact(req.params.id, req.user._id, readBody(req)) });
});
router.delete('/:id/impact', authenticate, authorize('Admin'), validateId, async (req, res) => {
  await clearImpact(req.params.id);
  res.sendStatus(204);
});

module.exports = router;
