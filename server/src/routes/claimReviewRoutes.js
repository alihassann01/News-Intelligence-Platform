const mongoose = require('mongoose');
const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { readBody } = require('../middleware/validateRequest');
const { ValidationError } = require('../utils/errors');
const { isTarget, listReviewItems, recordComparison } = require('../services/claimReview');

router.use(authenticate, authorize('Fact-Checker'));

router.get('/queue', async (req, res) => {
  const { page = '1' } = req.query;
  if (typeof page !== 'string' || !/^[1-9][0-9]{0,5}$/.test(page)) {
    throw new ValidationError('Page must be a positive integer of at most 6 digits');
  }
  const currentPage = Number(page);
  const limit = 20;
  const items = await listReviewItems();
  res.json({
    items: items.slice((currentPage - 1) * limit, currentPage * limit),
    pagination: { currentPage, totalPages: Math.ceil(items.length / limit), totalItems: items.length }
  });
});

router.post('/comparisons/:id', async (req, res) => {
  const { storyId, decision, note, expectedVersion } = readBody(req);
  if (!mongoose.isObjectIdOrHexString(storyId) || !isTarget(req.params.id) ||
      !['Confirmed', 'Rejected'].includes(decision) || !Number.isSafeInteger(expectedVersion) || expectedVersion < 0 ||
      typeof note !== 'string' || !note.trim() || note.trim().length > 1000) {
    throw new ValidationError('Provide a story, comparison, decision, note and current review version');
  }
  const review = await recordComparison({
    storyId, comparisonId: req.params.id, decision, note: note.trim(), reviewer: req.user._id, expectedVersion
  });
  res.json({ review });
});

module.exports = router;
