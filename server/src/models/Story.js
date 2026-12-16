const mongoose = require('mongoose');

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

module.exports = mongoose.model('Story', storySchema);