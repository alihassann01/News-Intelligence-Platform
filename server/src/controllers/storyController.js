const Story = require('../models/Story');
const Article = require('../models/Article');
const Follow = require('../models/Follow');
const { DEFAULT_TOPIC, topics } = require('../config/storyRules');
const { publicImpact } = require('../services/storyImpact');
const { buildStoryTimeline, sourceDetails } = require('../services/storyTimeline');

const topicOptions = topics.map(({ id, label }) => ({ id, label }));
const periodDays = new Map([['all', 0], ['day', 1], ['week', 7], ['month', 30], ['year', 365]]);
const activityDate = { $ifNull: ['$lastActivityAt', '$updatedAt', '$firstSeenAt'] };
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
    const { page: requestedPage = '1', limit: requestedLimit = '20', search = '', topic = '', sort = 'latest', period = 'all' } = req.query;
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

    if (!['latest', 'followed', 'covered', 'impact'].includes(sort)) throw new ValidationError('Unknown story sort');
    if (!periodDays.has(period)) throw new ValidationError('Unknown story activity period');

    const page = Number(requestedPage);
    const limit = Number(requestedLimit);
    const skip = (page - 1) * limit;
    const filter = {};
    if (sort === 'impact') {
      filter['impactAssessment.qualifies'] = true;
      filter.editorialApprovedAt = { $type: 'date' };
      filter['publishedExplainer.publishedAt'] = { $type: 'date' };
      filter.$expr = { $gte: ['$publishedExplainer.publishedAt', '$editorialApprovedAt'] };
    }
    if (topic) filter.topic = topic === DEFAULT_TOPIC ? { $in: [DEFAULT_TOPIC, null] } : topic;
    if (search.trim()) {
      const escapedSearch = search.trim().replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
      filter.title = { $regex: escapedSearch, $options: 'i' };
    }

    const days = periodDays.get(period);
    const cutoff = days ? new Date(Date.now() - days * 86_400_000) : null;
    if (cutoff) {
      const inPeriod = { $gte: [activityDate, cutoff] };
      filter.$expr = filter.$expr ? { $and: [filter.$expr, inPeriod] } : inPeriod;
    }

    const pipeline = [{ $match: filter }, { $set: { lastActivityAt: activityDate } }];
    const ranking = {};
    if (sort === 'followed') {
      pipeline.push(
        { $set: { followTarget: { $toString: '$_id' } } },
        { $lookup: {
          from: Follow.collection.name, localField: 'followTarget', foreignField: 'target', as: 'rankingRows',
          pipeline: [
            { $match: { kind: 'story', ...(cutoff ? { createdAt: { $gte: cutoff } } : {}) } },
            { $count: 'total' }
          ]
        } },
        { $set: { followerCount: { $ifNull: [{ $first: '$rankingRows.total' }, 0] } } }
      );
      ranking.followerCount = -1;
    } else if (sort === 'covered') {
      pipeline.push(
        { $lookup: {
          from: Article.collection.name, localField: 'articles', foreignField: '_id', as: 'rankingRows',
          pipeline: [
            { $match: { source: { $ne: null } } },
            { $group: { _id: '$source' } },
            { $count: 'total' }
          ]
        } },
        { $set: { sourceCount: { $ifNull: [{ $first: '$rankingRows.total' }, 0] } } }
      );
      ranking.sourceCount = -1;
    } else if (sort === 'impact') {
      ranking['impactAssessment.priority'] = -1;
    }

    const pageStages = [
      { $sort: { ...ranking, lastActivityAt: -1, _id: 1 } },
      { $skip: skip },
      { $limit: limit },
      { $project: {
        title: 1, firstSeenAt: 1, lastActivityAt: 1, topic: 1, claimCount: 1, followerCount: 1, sourceCount: 1, impactAssessment: 1,
        articleCount: { $size: { $ifNull: ['$articles', []] } }
      } }
    ];
    const [stories, total] = await Promise.all([
      Story.aggregate([...pipeline, ...pageStages]),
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
        claimCount: s.claimCount,
        ...(sort === 'followed' ? { followerCount: s.followerCount } : {}),
        ...(s.sourceCount !== undefined ? { sourceCount: s.sourceCount } : {}),
        ...(sort === 'impact' ? { impact: publicImpact(s.impactAssessment) } : {})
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
        ...(req.user?.role === 'Admin' ? { impactSuggestion: story.impactSuggestion ?? null } : {}),
        ...(req.user && (req.user.role === 'Admin' || (story.editorialApprovedAt && story.publishedExplainer?.publishedAt >= story.editorialApprovedAt))
          ? { impact: publicImpact(story.impactAssessment) } : {}),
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
