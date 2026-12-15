const router = require('express').Router();
const { validateId } = require('../middleware/validateRequest');
const { getSources, createSource, updateSource } = require('../controllers/sourceController');
const { ingestSource } = require('../controllers/storyController');
const { authenticate, authorize } = require('../middleware/auth');

// All source management endpoints are Admin only
router.use(authenticate, authorize('Admin'));

router.get('/', getSources);
router.post('/', createSource);
router.patch('/:id', validateId, updateSource);
router.post('/:id/ingest', validateId, ingestSource);

module.exports = router;
