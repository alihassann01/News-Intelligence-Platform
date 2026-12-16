const mongoose = require('mongoose');

const ingestionRunSchema = new mongoose.Schema({
  source: { type: mongoose.Schema.Types.ObjectId, ref: 'NewsSource', required: true },
  sourceName: { type: String, required: true },
  leaseToken: { type: String, required: true, select: false },
  trigger: { type: String, enum: ['scheduled', 'admin', 'manual-import'], required: true },
  requestId: { type: String, required: true },
  status: {
    type: String,
    enum: ['running', 'completed', 'partial', 'failed', 'interrupted'],
    default: 'running'
  },
  startedAt: { type: Date, default: Date.now },
  finishedAt: Date,
  errorCode: String,
  summary: {
    saved: { type: Number, default: 0 },
    skipped: { type: Number, default: 0 },
    errors: { type: Number, default: 0 },
    claimsExtracted: { type: Number, default: 0 }
  }
});

ingestionRunSchema.index({ startedAt: -1, _id: -1 });
ingestionRunSchema.index({ source: 1, status: 1 });

module.exports = mongoose.model('IngestionRun', ingestionRunSchema);
