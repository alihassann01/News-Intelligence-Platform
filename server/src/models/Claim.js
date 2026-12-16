const mongoose = require('mongoose');

const flagSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true },
  flaggedAt: { type: Date, default: Date.now }
}, { _id: false });

const claimSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true
  },
  story: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story',
    required: true
  },
  articles: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Article'
  }],
  articleVersion: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'ArticleVersion'
  },
  credibilityScore: {
    type: Number,
    min: 0,
    max: 1
  },
  conflicts: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Claim'
  }],
  flags: [flagSchema],
  flagCount: {
    type: Number,
    min: 0,
    default: 0
  },
  verdict: {
    type: String,
    enum: ['True', 'False', 'Misleading', 'Unverified']
  },
  verdictBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  verdictNotes: {
    type: String
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Claim', claimSchema);
