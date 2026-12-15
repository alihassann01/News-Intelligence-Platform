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
    enum: ['NEW_STORY', 'CLAIM_VERDICT', 'CLAIM_CONFLICT', 'SYSTEM']
  },
  message: {
    type: String,
    required: true
  },
  relatedStory: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story'
  },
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

module.exports = mongoose.model('Notification', notificationSchema);
