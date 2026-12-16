const mongoose = require('mongoose');

const followSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  kind: { type: String, enum: ['story', 'topic'], required: true },
  target: { type: String, required: true }
}, { timestamps: { createdAt: true, updatedAt: false } });

followSchema.index({ user: 1, kind: 1, target: 1 }, { unique: true });
followSchema.index({ kind: 1, target: 1, createdAt: 1 });

module.exports = mongoose.model('Follow', followSchema);
