const mongoose = require('mongoose');
const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { readBody } = require('../middleware/validateRequest');
const { importArticle } = require('../services/ingestionService');
const { ValidationError } = require('../utils/errors');

router.post('/import', authenticate, authorize('Admin', 'Fact-Checker'), async (req, res) => {
  const { sourceId, ...article } = readBody(req);
  if (!mongoose.isObjectIdOrHexString(sourceId)) throw new ValidationError('Invalid source ID');

  const summary = await importArticle(sourceId, article);
  res.status(summary.saved ? 201 : 200).json({ summary });
});

module.exports = router;
