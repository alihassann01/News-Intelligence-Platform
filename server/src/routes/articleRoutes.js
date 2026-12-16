const mongoose = require('mongoose');
const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { readBody } = require('../middleware/validateRequest');
const { importArticle } = require('../services/ingestionService');
const NewsSource = require('../models/NewsSource');
const { ValidationError } = require('../utils/errors');

const canImport = authorize('Admin', 'Fact-Checker');

router.get('/import-sources', authenticate, canImport, async (req, res) => {
  const sources = await NewsSource.find({ type: 'Manual', isActive: true }).sort({ name: 1 }).select('name').lean();
  res.json({ sources: sources.map(({ _id, name }) => ({ id: String(_id), name })) });
});

router.post('/import', authenticate, canImport, async (req, res) => {
  const { sourceId, ...article } = readBody(req);
  if (!mongoose.isObjectIdOrHexString(sourceId)) throw new ValidationError('Invalid source ID');

  const summary = await importArticle(sourceId, article, { requestId: req.requestId });
  res.status(summary.saved ? 201 : 200).json({ summary });
});

module.exports = router;
