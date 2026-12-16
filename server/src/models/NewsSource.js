const mongoose = require('mongoose');

const newsSourceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  type: {
    type: String,
    required: true,
    enum: ['RSS', 'API', 'Manual']
  },
  url: {
    type: String
  },
  credibilityScore: {
    type: Number,
    min: 0,
    max: 1,
    default: 0.5
  },
  originGroup: {
    type: String,
    trim: true,
    maxlength: 100,
    default: null
  },
  ingestionLease: {
    token: String,
    expiresAt: Date
  },
  isActive: {
    type: Boolean,
    required: true,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('NewsSource', newsSourceSchema);