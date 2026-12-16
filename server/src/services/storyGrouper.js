const Story = require('../models/Story');
const Article = require('../models/Article');

// Extract the significant words from a title (lowercase, no stop words, min 4 chars)
const STOP_WORDS = new Set([
  'the','and','for','are','but','not','you','all','can','had',
  'her','was','one','our','out','day','get','has','him','his',
  'how','its','may','new','now','old','see','two','who','did',
  'with','that','this','from','they','been','have','will','into',
  'more','what','when','your','said','than','then','them','were',
  'also','after','about','which','there','their','would','could',
  'over','some','just','into','other','than','says','amid'
]);

const keywords = (title) =>
  title
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));

// Count how many keywords two titles share
const overlap = (a, b) => {
  const ka = new Set(keywords(a));
  const kb = keywords(b);
  return kb.filter((w) => ka.has(w)).length;
};

const MATCH_THRESHOLD = 2; // at least 2 shared keywords = same story
const LOOKBACK_DAYS = 7;   // only consider stories updated within the last week

/**
 * Find or create a Story for the given article title.
 * Returns the Story document.
 */
const findOrCreateStory = async (articleTitle, session) => {
  const cutoff = new Date(Date.now() - LOOKBACK_DAYS * 24 * 60 * 60 * 1000);

  // Load recent stories and their first article titles for comparison
  const recentStories = await Story.find({ updatedAt: { $gte: cutoff } }).session(session ?? null)
    .populate({ path: 'articles', select: 'title', options: { limit: 1 } });

  for (const story of recentStories) {
    const representativeTitle = story.articles[0]?.title || story.title;
    if (overlap(articleTitle, representativeTitle) >= MATCH_THRESHOLD) {
      return story;
    }
  }

  // No match — create a new story
  return new Story({ title: articleTitle }).save({ session });
};

/**
 * Group a saved Article into a Story.
 * Updates both the Article and the Story documents.
 */
const groupArticle = async (article, session) => {
  let story = article.story ? await Story.findById(article.story).session(session ?? null) : null;
  if (!story) story = await Story.findOne({ articles: article._id }).session(session ?? null);
  if (!story) story = await findOrCreateStory(article.title, session);

  await Story.updateOne({ _id: story._id }, { $addToSet: { articles: article._id } }, { session });
  if (!story._id.equals(article.story)) {
    article.story = story._id;
    await article.save({ session });
  }
  return story;
};

module.exports = { groupArticle, findOrCreateStory, keywords, overlap };
