const mongoose = require('mongoose');

const eventSchema = new mongoose.Schema({
  type: { type: String, enum: ['NEW_STORY', 'STORY_UPDATE', 'CLAIM_VERDICT', 'CLAIM_CONFLICT', 'IMPACT_SUGGESTED', 'EXPLAINER_REQUESTED', 'EXPLAINER_READY'], required: true },
  story: { type: mongoose.Schema.Types.ObjectId, ref: 'Story', required: true },
  audienceRole: { type: String, enum: ['Admin', 'Fact-Checker'] },
  topic: { type: String, required: true },
  message: { type: String, required: true },
  processedAt: { type: Date, default: null }
}, { timestamps: { createdAt: true, updatedAt: false } });

eventSchema.index({ processedAt: 1, createdAt: 1, _id: 1 });
eventSchema.index({ processedAt: 1 }, { expireAfterSeconds: 7 * 24 * 60 * 60 });

module.exports = mongoose.model('OutboxEvent', eventSchema);
