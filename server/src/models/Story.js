const mongoose = require('mongoose');

const impactSchema = new mongoose.Schema({
  consequence: { type: String, required: true },
  reach: { type: String, required: true },
  urgency: { type: String, required: true },
  reason: { type: String, required: true, maxlength: 500 },
  evidenceUrl: { type: String, required: true },
  qualifies: { type: Boolean, required: true },
  priority: { type: Number, required: true },
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  assessedAt: { type: Date, required: true }
}, { _id: false });

const storySchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  firstSeenAt: {
    type: Date,
    required: true,
    default: Date.now
  },
  topic: String,
  latestPublishedAt: Date,
  lastActivityAt: Date,
  articles: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Article'
  }],
  impactAssessment: impactSchema,
  impactSuggestion: mongoose.Schema.Types.Mixed,
  editorialApprovedAt: Date,
  editorialScanAttemptAt: Date,
  editorialDraftAttemptAt: Date,
  editorialScannedActivityAt: Date,
  explainerDraft: mongoose.Schema.Types.Mixed,
  publishedExplainer: mongoose.Schema.Types.Mixed,
  claimCount: {
    type: Number,
    min: 0,
    default: 0
  }
}, {
  timestamps: true
});

storySchema.index({ latestPublishedAt: 1 });
storySchema.index({ lastActivityAt: -1, _id: -1 });
storySchema.index({ 'impactAssessment.qualifies': 1, 'impactAssessment.priority': -1 }, {
  partialFilterExpression: { 'impactAssessment.qualifies': true }
});

module.exports = mongoose.model('Story', storySchema);