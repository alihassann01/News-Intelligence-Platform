const router = require('express').Router();
const { validateId } = require('../middleware/validateRequest');
const { flagClaim, setVerdict } = require('../controllers/claimController');
const { authenticate, authorize } = require('../middleware/auth');

// POST /api/claims/:id/flag  — authenticated Readers (and above)
router.post('/:id/flag', authenticate, authorize('Reader', 'Fact-Checker'), validateId, flagClaim);

// POST /api/claims/:id/verdict  — Fact-Checker only
router.post('/:id/verdict', authenticate, authorize('Fact-Checker'), validateId, setVerdict);

module.exports = router;
