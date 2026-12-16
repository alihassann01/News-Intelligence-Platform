const router = require('express').Router();
const { authenticate, authorize } = require('../middleware/auth');
const { ValidationError } = require('../utils/errors');
const IngestionRun = require('../models/IngestionRun');
const SecurityEvent = require('../models/SecurityEvent');
const { serializeRun } = require('../services/ingestionRuns');

const onlyAdmin = authorize('Admin');
const pageSize = 20;

function readPage(req) {
  const { page = '1' } = req.query;
  if (typeof page !== 'string' || !/^[1-9][0-9]{0,5}$/.test(page)) {
    throw new ValidationError('Page must be a positive integer of at most 6 digits');
  }
  return Number(page);
}

function paginate(query, page) {
  return query.skip((page - 1) * pageSize).limit(pageSize);
}

function pagination(page, totalItems) {
  return { currentPage: page, totalPages: Math.ceil(totalItems / pageSize), totalItems };
}

router.get('/ingestion-runs', authenticate, onlyAdmin, async (req, res) => {
  const page = readPage(req);
  const [runs, total] = await Promise.all([
    paginate(IngestionRun.find().select('+leaseToken').sort({ startedAt: -1, _id: -1 }), page)
      .populate('source', 'ingestionLease').lean(),
    IngestionRun.countDocuments()
  ]);
  res.json({ runs: runs.map(serializeRun), pagination: pagination(page, total) });
});

router.get('/security-events', authenticate, onlyAdmin, async (req, res) => {
  const page = readPage(req);
  const [events, total] = await Promise.all([
    paginate(SecurityEvent.find().select('type requestId route method occurredAt').sort({ occurredAt: -1, _id: -1 }), page)
      .lean(),
    SecurityEvent.countDocuments()
  ]);
  res.json({
    events: events.map(({ _id, ...event }) => ({ id: String(_id), ...event })),
    pagination: pagination(page, total)
  });
});

module.exports = router;
