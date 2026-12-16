const Story = require('../models/Story');
const { DEFAULT_TOPIC, topics } = require('../config/storyRules');
const { buildStoryTimeline, sourceDetails } = require('../services/storyTimeline');

const topicOptions = topics.map(({ id, label }) => ({ id, label }));
const { ingestSource } = require('../services/ingestionService');
const { NotFoundError, ValidationError } = require('../utils/errors');

// POST /api/sources/:id/ingest  (Admin only)
exports.ingestSource = async (req, res, next) => {
  try {
    const summary = await ingestSource(req.params.id, { requestId: req.requestId });
    res.status(200).json({ message: 'Ingestion complete', summary });
  } catch (err) {
    next(err);
  }
};

// GET /api/stories
exports.getStories = async (req, res, next) => {
  try {
    const { page: requestedPage = '1', limit: requestedLimit = '20', search = '', topic = '' } = req.query;
    if (typeof requestedPage !== 'string' || !/^\d{1,9}$/.test(requestedPage) || Number(requestedPage) < 1) {
      throw new ValidationError('Page must be a positive integer of at most 9 digits');
    }
    if (typeof requestedLimit !== 'string' || !/^\d{1,2}$/.test(requestedLimit) ||
        Number(requestedLimit) < 1 || Number(requestedLimit) > 50) {
      throw new ValidationError('Limit must be an integer between 1 and 50');
    }
    if (typeof search !== 'string' || search.length > 100) {
      throw new ValidationError('Search must be a string with at most 100 characters');
    }

    if (topic !== '' && !topicOptions.some(({ id }) => id === topic)) {
      throw new ValidationError('Unknown story topic');
    }

    const page = Number(requestedPage);
    const limit = Number(requestedLimit);
    const skip = (page - 1) * limit;
    const filter = {};
    if (topic) filter.topic = topic === DEFAULT_TOPIC ? { $in: [DEFAULT_TOPIC, null] } : topic;
    if (search.trim()) {
      const escapedSearch = search.trim().replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
      filter.title = { $regex: escapedSearch, $options: 'i' };
    }

    const [stories, total] = await Promise.all([
      Story.aggregate([
        { $match: filter },
        { $set: { lastActivityAt: { $ifNull: ['$lastActivityAt', '$updatedAt', '$firstSeenAt'] } } },
        { $sort: { lastActivityAt: -1, _id: 1 } },
        { $skip: skip },
        { $limit: limit },
        { $project: { title: 1, firstSeenAt: 1, lastActivityAt: 1, topic: 1, claimCount: 1, articleCount: { $size: '$articles' } } }
      ]),
      Story.countDocuments(filter)
    ]);

    res.status(200).json({
      stories: stories.map((s) => ({
        id: s._id.toString(),
        title: s.title,
        firstSeenAt: s.firstSeenAt,
        lastActivityAt: s.lastActivityAt,
        topic: s.topic ?? DEFAULT_TOPIC,
        articleCount: s.articleCount,
        claimCount: s.claimCount
      })),
      topics: topicOptions,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total
      }
    });
  } catch (err) {
    next(err);
  }
};

// GET /api/stories/:id
exports.getStory = async (req, res, next) => {
  try {
    const story = await Story.findById(req.params.id).populate({
      path: 'articles',
      select: 'title url content publishedDate source createdAt revisionNumber storyMatch',
      populate: { path: 'source', select: 'name credibilityScore' }
    });

    if (!story) throw new NotFoundError('Story not found');
    const timeline = await buildStoryTimeline(story);

    res.status(200).json({
      story: {
        id: story._id.toString(),
        title: story.title,
        firstSeenAt: story.firstSeenAt,
        lastActivityAt: story.lastActivityAt ?? story.updatedAt ?? story.firstSeenAt,
        topic: story.topic ?? DEFAULT_TOPIC,
        claimCount: story.claimCount,
        timeline,
        articles: story.articles.map((a) => ({
          id: a._id.toString(),
          title: a.title,
          url: a.url,
          publishedDate: a.publishedDate,
          revisionNumber: a.revisionNumber ?? 1,
          ...(a.storyMatch?.score !== undefined ? { storyMatch: a.storyMatch } : {}),
          source: sourceDetails(a)
        }))
      }
    });
  } catch (err) {
    next(err);
  }
};
