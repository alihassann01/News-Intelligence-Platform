const router = require('express').Router();
const { getStories, getStory } = require('../controllers/storyController');
const { getStoryClaims } = require('../controllers/claimController');

router.get('/', getStories);
router.get('/:id', getStory);
router.get('/:id/claims', getStoryClaims);

module.exports = router;
