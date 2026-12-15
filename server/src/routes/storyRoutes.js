const router = require('express').Router();
const { validateId } = require('../middleware/validateRequest');
const { authenticate } = require('../middleware/auth');
const { getStories, getStory } = require('../controllers/storyController');
const { getStoryClaims } = require('../controllers/claimController');

router.use(authenticate);
router.get('/', getStories);
router.get('/:id', validateId, getStory);
router.get('/:id/claims', validateId, getStoryClaims);

module.exports = router;
