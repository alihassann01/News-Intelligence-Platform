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

module.exports = mongoose.model('Notification', notificationSchema);