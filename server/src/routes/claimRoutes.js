const router = require('express').Router();
const { flagClaim, setVerdict } = require('../controllers/claimController');
const { authenticate, authorize } = require('../middleware/auth');

// POST /api/claims/:id/flag  — authenticated Readers (and above)
router.post('/:id/flag', authenticate, flagClaim);

// POST /api/claims/:id/verdict  — Fact-Checker or Admin only
router.post('/:id/verdict', authenticate, authorize('Fact-Checker', 'Admin'), setVerdict);

module.exports = router;
