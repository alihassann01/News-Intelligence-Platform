const router = require('express').Router();
const mongoose = require('mongoose');
const Follow = require('../models/Follow');
const Story = require('../models/Story');
const { topics } = require('../config/storyRules');
const { authenticate, authorize } = require('../middleware/auth');
const { NotFoundError, ValidationError } = require('../utils/errors');

const topicLabels = new Map(topics.map(({ id, label }) => [id, label]));
router.use(authenticate, authorize('Reader', 'Fact-Checker'));

function followKey(req) {
  const { kind, target } = req.params;
  if (kind === 'topic' && topicLabels.has(target)) return { user: req.user._id, kind, target };
  if (kind === 'story' && mongoose.isObjectIdOrHexString(target)) {
    return { user: req.user._id, kind, target: target.toLowerCase() };
  }
  throw new ValidationError('Choose a valid story or topic');
}

router.get('/', async (req, res) => {
  const rows = await Follow.find({ user: req.user._id }).sort({ createdAt: -1, _id: -1 }).lean();
  const ids = rows.filter(({ kind }) => kind === 'story').map(({ target }) => target);
  const stories = ids.length ? await Story.find({ _id: { $in: ids } }).select('title').lean() : [];
  const titles = new Map(stories.map(({ _id, title }) => [String(_id), title]));
  res.json({
    follows: rows.map(({ kind, target, createdAt }) => ({
      kind, target, createdAt, label: (kind === 'story' ? titles.get(target) : topicLabels.get(target)) ?? null
    }))
  });
});

router.put('/:kind/:target', async (req, res) => {
  const key = followKey(req);
  if (key.kind === 'story' && !await Story.exists({ _id: key.target })) {
    throw new NotFoundError('Story not found');
  }
  await Follow.init();
  try {
    await Follow.updateOne(key, { $setOnInsert: { createdAt: new Date() } }, { upsert: true, timestamps: false });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }
  res.sendStatus(204);
});

router.delete('/:kind/:target', async (req, res) => {
  await Follow.deleteOne(followKey(req));
  res.sendStatus(204);
});

module.exports = router;
