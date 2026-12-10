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
    const page = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit) || 20));
    const skip = (page - 1) * limit;

    const filter = {};
    if (req.query.search) {
      filter.title = { $regex: req.query.search, $options: 'i' };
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
