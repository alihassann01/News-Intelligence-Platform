const mongoose = require('mongoose');

const articleVersionSchema = new mongoose.Schema({
  article: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Article',
    required: true
  },
  number: { type: Number, required: true, min: 1 },
  fingerprint: { type: String, required: true },
  evidenceSchemaVersion: Number,
  title: { type: String, required: true },
  content: String,
  publishedDate: Date
}, { timestamps: { createdAt: 'createdAt', updatedAt: false } });

articleVersionSchema.index({ article: 1, number: 1 }, { unique: true });
articleVersionSchema.index({ article: 1, fingerprint: 1 }, { unique: true });

module.exports = mongoose.model('ArticleVersion', articleVersionSchema);
