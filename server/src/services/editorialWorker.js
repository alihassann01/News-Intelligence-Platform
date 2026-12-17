const mongoose = require('mongoose');
const Story = require('../models/Story');
const OutboxEvent = require('../models/OutboxEvent');
const { queueStoryEvent } = require('./notificationOutbox');
const { loadEvidence, researchExplainer, suggestImpact } = require('./explainerResearch');
const { buildAssessment, publicImpact } = require('./storyImpact');

const minute = 60_000;
const scanLimit = 12;
const draftLimit = 6;

async function scanStory(day) {
  if (await Story.countDocuments({ editorialScanAttemptAt: { $gte: day } }) >= scanLimit) return;
  const attemptedAt = new Date();
  const story = await Story.findOneAndUpdate({
    'articles.0': { $exists: true },
    impactAssessment: { $exists: false },
    impactSuggestion: { $exists: false },
    $or: [{ editorialScanAttemptAt: { $exists: false } }, { editorialScanAttemptAt: { $lt: day } }],
    $expr: { $gt: [
      { $ifNull: ['$lastActivityAt', '$firstSeenAt'] },
      { $ifNull: ['$editorialScannedActivityAt', new Date(0)] }
    ] }
  }, { $set: { editorialScanAttemptAt: attemptedAt } }, {
    sort: { editorialScanAttemptAt: 1, lastActivityAt: -1 }, returnDocument: 'after', timestamps: false
  }).lean();
  if (!story) return;

  const evidence = await loadEvidence(story._id);
  const assessment = evidence.length ? buildAssessment(null, await suggestImpact(story, evidence)) : null;
  const update = { editorialScannedActivityAt: story.lastActivityAt ?? story.firstSeenAt };
  if (assessment?.qualifies) update.impactSuggestion = publicImpact(assessment);

  await OutboxEvent.init();
  await mongoose.connection.transaction(async (session) => {
    const result = await Story.updateOne({
      _id: story._id, editorialScanAttemptAt: attemptedAt, impactAssessment: { $exists: false }
    }, { $set: update }, { session, timestamps: false });
    if (result.modifiedCount && update.impactSuggestion) {
      await queueStoryEvent(story, 'IMPACT_SUGGESTED',
        'Gemini shortlisted ' + story.title + ' for Hall of Fame review.', session, 'Admin');
    }
  });
}

async function draftApprovedStory(day) {
  if (await Story.countDocuments({ editorialDraftAttemptAt: { $gte: day } }) >= draftLimit) return;
  const attemptedAt = new Date();
  const story = await Story.findOneAndUpdate({
    'articles.0': { $exists: true },
    'impactAssessment.qualifies': true,
    editorialApprovedAt: { $type: 'date' },
    explainerDraft: { $exists: false },
    $or: [{ editorialDraftAttemptAt: { $exists: false } }, { editorialDraftAttemptAt: { $lt: day } }]
  }, { $set: { editorialDraftAttemptAt: attemptedAt } }, {
    sort: { editorialApprovedAt: 1 }, returnDocument: 'after', timestamps: false
  }).lean();
  if (!story) return;
  const evidence = await loadEvidence(story._id);
  if (!evidence.length) return;
  const sections = await researchExplainer(story, evidence);

  await OutboxEvent.init();
  await mongoose.connection.transaction(async (session) => {
    const result = await Story.updateOne({
      _id: story._id, editorialApprovedAt: story.editorialApprovedAt,
      editorialDraftAttemptAt: attemptedAt, explainerDraft: { $exists: false }
    }, { $set: { explainerDraft: { sections, version: 1 } } }, { session, timestamps: false });
    if (result.modifiedCount) {
      await queueStoryEvent(story, 'EXPLAINER_READY',
        'Gemini drafted the Hall of Fame explainer for ' + story.title + '. Review it before publishing.',
        session, 'Fact-Checker');
    }
  });
}

function startEditorialWorker() {
  if (process.env.EDITORIAL_AI_ENABLED !== 'true' || !process.env.GEMINI_API_KEY?.trim()) return async () => {};
  let stopped = false;
  let active;
  let timer;
  const tick = () => {
    active = (async () => {
      const day = new Date();
      day.setUTCHours(0, 0, 0, 0);
      for (const job of [draftApprovedStory, scanStory]) {
        if (stopped) break;
        try {
          await job(day);
        } catch (error) {
          console.error('Editorial AI step failed', { step: job.name, error: error.name });
          if (error.name === 'RateLimitError') break;
        }
      }
      if (!stopped) timer = setTimeout(tick, minute);
    })();
  };
  timer = setTimeout(tick, 1000);
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await active;
  };
}

module.exports = { startEditorialWorker, scanStory, draftApprovedStory };
