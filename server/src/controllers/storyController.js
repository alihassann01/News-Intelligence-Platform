const Story = require('../models/Story');
const { ingestSource } = require('../services/ingestionService');
const { NotFoundError, ValidationError } = require('../utils/errors');

// POST /api/sources/:id/ingest  (Admin only)
exports.ingestSource = async (req, res, next) => {
  try {
    const summary = await ingestSource(req.params.id);
    res.status(200).json({ message: 'Ingestion complete', summary });
  } catch (err) {
    next(err);
  }
};

// GET /api/stories
exports.getStories = async (req, res, next) => {
  try {
    const { page: requestedPage = '1', limit: requestedLimit = '20', search = '' } = req.query;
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

    const page = Number(requestedPage);
    const limit = Number(requestedLimit);
    const skip = (page - 1) * limit;
    const filter = {};
    if (search.trim()) {
      const escapedSearch = search.trim().replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
      filter.title = { $regex: escapedSearch, $options: 'i' };
    }

    const [stories, total] = await Promise.all([
      Story.find(filter)
        .sort({ firstSeenAt: -1 })
        .skip(skip)
        .limit(limit)
        .select('title firstSeenAt claimCount articles'),
      Story.countDocuments(filter)
    ]);

    res.status(200).json({
      stories: stories.map((s) => ({
        id: s._id.toString(),
        title: s.title,
        firstSeenAt: s.firstSeenAt,
        articleCount: s.articles.length,
        claimCount: s.claimCount
      })),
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
      select: 'title url publishedDate source',
      populate: { path: 'source', select: 'name credibilityScore' }
    });

    if (!story) throw new NotFoundError('Story not found');

    res.status(200).json({
      story: {
        id: story._id.toString(),
        title: story.title,
        firstSeenAt: story.firstSeenAt,
        claimCount: story.claimCount,
        articles: story.articles.map((a) => ({
          id: a._id.toString(),
          title: a.title,
          url: a.url,
          publishedDate: a.publishedDate,
          source: {
            name: a.source?.name,
            credibilityScore: a.source?.credibilityScore
          }
        }))
      }
    });
  } catch (err) {
    next(err);
  }
};
