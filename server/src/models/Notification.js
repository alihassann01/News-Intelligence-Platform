const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    required: true,
    enum: ['NEW_STORY', 'STORY_UPDATE', 'CLAIM_VERDICT', 'CLAIM_CONFLICT', 'IMPACT_SUGGESTED', 'EXPLAINER_REQUESTED', 'EXPLAINER_READY', 'SYSTEM']
  },
  message: {
    type: String,
    required: true
  },
  relatedStory: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story'
  },
  event: { type: mongoose.Schema.Types.ObjectId, ref: 'OutboxEvent' },
  isRead: {
    type: Boolean,
    required: true,
    default: false
  }
}, {
  timestamps: true
});

// Index for fast per-user notification queries and unread filtering
notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

notificationSchema.index({ user: 1, createdAt: -1, _id: -1 });
notificationSchema.index({ user: 1, event: 1 }, {
  unique: true, partialFilterExpression: { event: { $type: 'objectId' } }
});

module.exports = mongoose.model('Notification', notificationSchema);
