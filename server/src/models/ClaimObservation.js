const mongoose = require('mongoose');

const measurementSchema = new mongoose.Schema({
  raw: String,
  value: String,
  unit: String
}, { _id: false });

const observationSchema = new mongoose.Schema({
  claim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim', required: true },
  story: { type: mongoose.Schema.Types.ObjectId, ref: 'Story', required: true },
  article: { type: mongoose.Schema.Types.ObjectId, ref: 'Article', required: true },
  articleVersion: { type: mongoose.Schema.Types.ObjectId, ref: 'ArticleVersion', required: true },
  source: { type: mongoose.Schema.Types.ObjectId, ref: 'NewsSource', required: true },
  excerptKey: { type: String, required: true },
  excerpt: { type: String, required: true },
  origin: { type: String, enum: ['title', 'body'], required: true },
  entity: String,
  measurements: [measurementSchema],
  referenceDates: [String]
}, { timestamps: true });

observationSchema.index({ articleVersion: 1, excerptKey: 1 }, { unique: true });
observationSchema.index({ story: 1, claim: 1 });
observationSchema.index({ referenceDates: 1 });

module.exports = mongoose.model('ClaimObservation', observationSchema);
