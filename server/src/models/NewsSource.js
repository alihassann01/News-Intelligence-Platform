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
  isActive: {
    type: Boolean,
    required: true,
    default: true
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('NewsSource', newsSourceSchema);