const mongoose = require('mongoose');

const reviewSchema = new mongoose.Schema({
  kind: { type: String, enum: ['comparison', 'verdict'], required: true },
  target: { type: String, required: true },
  story: { type: mongoose.Schema.Types.ObjectId, ref: 'Story', required: true },
  claim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim' },
  reviewer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  decision: { type: String, required: true },
  note: { type: String, required: true, maxlength: 1000 },
  evidenceUrl: String,
  version: { type: Number, required: true }
}, { timestamps: { createdAt: true, updatedAt: false } });

reviewSchema.index({ kind: 1, target: 1, version: 1 }, { unique: true });
reviewSchema.index({ story: 1 });

module.exports = mongoose.model('ClaimReview', reviewSchema);
