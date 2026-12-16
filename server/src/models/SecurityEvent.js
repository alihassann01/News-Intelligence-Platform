const mongoose = require('mongoose');

const securityEventSchema = new mongoose.Schema({
  type: { type: String, enum: ['failed-login', 'access-denied'], required: true },
  requestId: { type: String, required: true },
  route: { type: String, required: true },
  method: { type: String, required: true },
  occurredAt: { type: Date, default: Date.now }
});

securityEventSchema.index({ occurredAt: -1, _id: -1 });

module.exports = mongoose.model('SecurityEvent', securityEventSchema);
