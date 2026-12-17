const mongoose = require('mongoose');
const OutboxEvent = require('../models/OutboxEvent');
const { queueStoryEvent } = require('./notificationOutbox');
const Story = require('../models/Story');
const parseHttpUrl = require('../utils/parseHttpUrl');
const { ValidationError, NotFoundError } = require('../utils/errors');

const consequenceLevels = new Map([['limited', 1], ['substantial', 2], ['severe', 3]]);
const reachLevels = new Map([['limited', 1], ['regional', 2], ['widespread', 3]]);
const urgencyLevels = new Map([['ongoing', 1], ['developing', 2], ['immediate', 3]]);

function publicImpact(assessment) {
  if (!assessment) return null;
  const { consequence, reach, urgency, reason, evidenceUrl, qualifies, assessedAt } = assessment;
  return { consequence, reach, urgency, reason, evidenceUrl, qualifies, assessedAt };
}

function buildAssessment(reviewer, { consequence, reach, urgency, reason, evidenceUrl }) {
  const harm = consequenceLevels.get(consequence);
  const scope = reachLevels.get(reach);
  const time = urgencyLevels.get(urgency);
  if (!harm || !scope || !time) throw new ValidationError('Choose a consequence, reach, and urgency level');
  if (typeof reason !== 'string' || !reason.trim() || reason.trim().length > 500 || !parseHttpUrl(evidenceUrl)) {
    throw new ValidationError('Enter a reason of up to 500 characters and a valid evidence URL');
  }

  const qualifies = (harm === 3 && (scope >= 2 || time === 3)) ||
    (harm === 2 && scope === 3 && time === 3);
  const impactAssessment = {
    consequence, reach, urgency, reason: reason.trim(), evidenceUrl: evidenceUrl.trim(), qualifies,
    priority: harm * 100 + time * 10 + scope, reviewer, assessedAt: new Date()
  };
  return impactAssessment;
}

async function assessImpact(storyId, reviewer, fields) {
  const impactAssessment = buildAssessment(reviewer, fields);
  await OutboxEvent.init();
  await mongoose.connection.transaction(async (session) => {
    const story = await Story.findById(storyId).select('title topic editorialApprovedAt').session(session).lean();
    if (!story) throw new NotFoundError('Story not found');
    const update = { $set: { impactAssessment }, $unset: { impactSuggestion: 1 } };
    if (impactAssessment.qualifies && !story.editorialApprovedAt) {
      update.$set.editorialApprovedAt = impactAssessment.assessedAt;
      update.$unset.editorialDraftAttemptAt = 1;
      await queueStoryEvent(story, 'EXPLAINER_REQUESTED',
        'Admin approved ' + story.title + ' for Hall of Fame review.', session, 'Fact-Checker');
    }
    if (!impactAssessment.qualifies) update.$unset.editorialApprovedAt = 1;
    await Story.updateOne({ _id: storyId }, update, { session, timestamps: false });
  });
  return publicImpact(impactAssessment);
}

async function clearImpact(storyId) {
  const result = await Story.updateOne({ _id: storyId }, { $unset: { impactAssessment: 1, editorialApprovedAt: 1, impactSuggestion: 1 } }, { timestamps: false });
  if (!result.matchedCount) throw new NotFoundError('Story not found');
}

module.exports = { assessImpact, clearImpact, publicImpact, buildAssessment };
