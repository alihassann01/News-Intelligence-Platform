const mongoose = require('mongoose');

const quotaSchema = new mongoose.Schema({
  _id: String,
  count: { type: Number, default: 0 }
});

module.exports = mongoose.model('FlagQuota', quotaSchema);
