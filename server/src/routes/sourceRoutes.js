const router = require('express').Router();
const { getSources, createSource, toggleActive } = require('../controllers/sourceController');
const { authenticate, authorize } = require('../middleware/auth');

// All source management endpoints are Admin only
router.use(authenticate, authorize('Admin'));

router.get('/', getSources);
router.post('/', createSource);
router.patch('/:id', toggleActive);

module.exports = router;
