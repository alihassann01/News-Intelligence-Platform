const router = require('express').Router();
const Notification = require('../models/Notification');
const { authenticate } = require('../middleware/auth');
const { validateId } = require('../middleware/validateRequest');
const { NotFoundError, ValidationError } = require('../utils/errors');

router.use(authenticate);

router.get('/', async (req, res) => {
  const { page = '1', editorial } = req.query;
  if (typeof page !== 'string' || !/^[1-9][0-9]{0,5}$/.test(page)) {
    throw new ValidationError('Page must be a positive integer of at most 6 digits');
  }
  const currentPage = Number(page);
  const filter = { user: req.user._id };
  if (editorial === 'true') {
    filter.type = { $in: ['IMPACT_SUGGESTED', 'EXPLAINER_REQUESTED', 'EXPLAINER_READY'] };
  }
  const limit = 20;
  const [rows, totalItems] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 })
      .skip((currentPage - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(filter)
  ]);
  res.json({
    notifications: rows.map(({ _id, type, message, relatedStory, isRead, createdAt }) =>
      ({ id: String(_id), type, message, storyId: relatedStory ? String(relatedStory) : null, isRead, createdAt })),
    pagination: { currentPage, totalItems, totalPages: Math.ceil(totalItems / limit) }
  });
});

router.get('/unread-count', async (req, res) => {
  res.json({ unreadCount: await Notification.countDocuments({ user: req.user._id, isRead: false }) });
});

router.patch('/read-all', async (req, res) => {
  await Notification.updateMany({ user: req.user._id, isRead: false }, { $set: { isRead: true } });
  res.sendStatus(204);
});

router.patch('/:id/read', validateId, async (req, res) => {
  const result = await Notification.updateOne({ _id: req.params.id, user: req.user._id }, { $set: { isRead: true } });
  if (!result.matchedCount) throw new NotFoundError('Notification not found');
  res.sendStatus(204);
});

module.exports = router;
