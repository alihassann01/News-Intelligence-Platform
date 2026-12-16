const mongoose = require('mongoose');

const articleSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true
  },
  url: {
    type: String,
    required: true,
    unique: true
  },
  canonicalUrl: {
    type: String,
    unique: true,
    sparse: true
  },
  revisionNumber: {
    type: Number,
    min: 1
  },
  content: {
    type: String
  },
  publishedDate: {
    type: Date
  },
  source: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'NewsSource',
    required: true
  },
  storyMatch: {
    score: Number,
    terms: { type: [String], default: undefined }
  },
  story: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Story'
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Article', articleSchema);