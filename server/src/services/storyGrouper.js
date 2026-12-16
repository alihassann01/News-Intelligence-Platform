const Story = require('../models/Story');
const Article = require('../models/Article');
const StoryAssignment = require('../models/StoryAssignment');
const { MATCH_WINDOW_MS, MATCH_THRESHOLD, DEFAULT_TOPIC, topics } = require('../config/storyRules');

const STOP_WORDS = new Set([
  'the','and','for','are','but','not','you','all','can','had',
  'her','was','one','our','out','day','get','has','him','his',
  'how','its','may','new','now','old','see','two','who','did',
  'with','that','this','from','they','been','have','will','into',
  'more','what','when','your','said','than','then','them','were',
  'also','after','about','which','there','their','would','could',
  'over','some','just','into','other','than','says','amid'
]);

function keywords(title) {
  const tokens = title.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  return [...new Set(tokens.filter((term) => term.length >= 4 && !STOP_WORDS.has(term)))];
}

function storyTerms(title) {
  const normalizedTitle = title.normalize('NFKC');
  const terms = new Set(keywords(normalizedTitle));
  const words = normalizedTitle.matchAll(/[\p{L}\p{N}]+/gu);
  let previous;
  for (const word of words) {
    if (previous && /^\p{Lu}/u.test(previous[0]) && /^\p{Lu}/u.test(word[0]) &&
        !STOP_WORDS.has(previous[0].toLowerCase()) && !STOP_WORDS.has(word[0].toLowerCase()) &&
        /^\s+$/u.test(normalizedTitle.slice(previous.index + previous[0].length, word.index))) {
      terms.add((previous[0] + ' ' + word[0]).toLowerCase());
    }
    previous = word;
  }
  return terms;
}

function jaccard(left, right) {
  let shared = 0;
  for (const term of left) {
    if (right.has(term)) shared++;
  }
  const total = left.size + right.size - shared;
  return total ? shared / total : 0;
}

function classifyTopic(title) {
  const words = new Set(keywords(title));
  let best = DEFAULT_TOPIC;
  let hits = 0;
  for (const topic of topics) {
    const score = topic.terms.filter((word) => words.has(word)).length;
    if (score > hits) {
      hits = score;
      best = topic.id;
    }
  }
  return best;
}

async function legacyPublicationDates(stories, session) {
  const ids = [...new Set(stories.flatMap((story) => story.articles.map(String)))];
  if (!ids.length) return new Map();
  const articles = await Article.find({ _id: { $in: ids } })
    .select('publishedDate').lean().session(session ?? null);
  return new Map(articles.map((article) => [String(article._id), article.publishedDate]));
}

function legacyPublication(story, dates) {
  let latest;
  for (const id of story.articles) {
    const date = dates.get(String(id));
    if (date && (!latest || date > latest)) latest = date;
  }
  return latest;
}

const assignmentKey = 'article-story-assignment';

async function prepareStoryAssignment() {
  await StoryAssignment.init();
  await StoryAssignment.updateOne(
    { _id: assignmentKey },
    { $setOnInsert: { revision: 0 } },
    { upsert: true }
  );
}

async function findOrCreateStory(title, publishedDate, session) {
  // Competing transactions retry if another source assigns a story first.
  await StoryAssignment.updateOne({ _id: assignmentKey }, { $inc: { revision: 1 } }, { session });
  const lower = new Date(publishedDate.getTime() - MATCH_WINDOW_MS);
  const upper = new Date(publishedDate.getTime() + MATCH_WINDOW_MS);
  const candidates = await Story.find({
    $or: [
      { latestPublishedAt: { $gte: lower, $lte: upper } },
      { latestPublishedAt: null }
    ]
  }).session(session ?? null);
  const dates = await legacyPublicationDates(candidates.filter((story) => !story.latestPublishedAt), session);
  const incomingTerms = storyTerms(title);
  const ranked = candidates.flatMap((story) => {
    const latest = story.latestPublishedAt ?? legacyPublication(story, dates) ?? story.firstSeenAt;
    if (!latest || latest < lower || latest > upper) return [];
    const candidateTerms = storyTerms(story.title);
    const score = jaccard(incomingTerms, candidateTerms);
    const terms = [...incomingTerms].filter((term) => candidateTerms.has(term));
    return score >= MATCH_THRESHOLD ? [{ story, score, terms, latest }] : [];
  });
  ranked.sort((a, b) => b.score - a.score || b.latest - a.latest || a.story.id.localeCompare(b.story.id));

  if (ranked.length) {
    const { story, score, terms } = ranked[0];
    return { story, match: { score, terms } };
  }
  const story = await new Story({ title, topic: classifyTopic(title), latestPublishedAt: publishedDate }).save({ session });
  return { story };
}

async function groupArticle(article, session) {
  const publication = article.publishedDate ?? article.createdAt;
  let story = article.story ? await Story.findById(article.story).session(session ?? null) : null;
  if (!story) story = await Story.findOne({ articles: article._id }).session(session ?? null);
  if (!story) {
    const assigned = await findOrCreateStory(article.title, publication, session);
    story = assigned.story;
    if (assigned.match) article.storyMatch = assigned.match;
  }

  const latest = story.latestPublishedAt ??
    legacyPublication(story, await legacyPublicationDates([story], session));
  story.topic ??= classifyTopic(story.title);
  await Story.updateOne(
    { _id: story._id },
    {
      $addToSet: { articles: article._id },
      $max: { latestPublishedAt: latest > publication ? latest : publication },
      $set: { topic: story.topic }
    },
    { session }
  );
  if (!story._id.equals(article.story)) {
    article.story = story._id;
    await article.save({ session });
  }
  return story;
}

module.exports = { prepareStoryAssignment, groupArticle, keywords, storyTerms, jaccard, classifyTopic };
