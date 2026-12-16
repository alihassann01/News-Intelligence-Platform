const mongoose = require('mongoose');

const claimFlagSchema = new mongoose.Schema({
  claim: { type: mongoose.Schema.Types.ObjectId, ref: 'Claim', required: true },
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  reason: { type: String, required: true, maxlength: 500 }
}, { timestamps: { createdAt: true, updatedAt: false } });

claimFlagSchema.index({ claim: 1, user: 1 }, { unique: true });
claimFlagSchema.index({ createdAt: 1 });

module.exports = mongoose.model('ClaimFlag', claimFlagSchema);
