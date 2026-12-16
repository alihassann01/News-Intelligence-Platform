const { randomUUID } = require('node:crypto');
const NewsSource = require('../models/NewsSource');
const { ConflictError } = require('../utils/errors');

const LEASE_MS = 60_000;

async function withSourceLease(sourceId, action) {
  const token = randomUUID();
  const now = new Date();
  const result = await NewsSource.updateOne({
    _id: sourceId,
    isActive: true,
    $or: [
      { 'ingestionLease.expiresAt': { $exists: false } },
      { 'ingestionLease.expiresAt': { $lte: now } }
    ]
  }, {
    $set: { ingestionLease: { token, expiresAt: new Date(now.getTime() + LEASE_MS) } }
  }, { timestamps: false });

  if (!result.matchedCount) throw new ConflictError('Source is inactive or already being ingested');

  try {
    return await action(token);
  } finally {
    try {
      await NewsSource.updateOne(
        { _id: sourceId, 'ingestionLease.token': token },
        { $unset: { ingestionLease: '' } },
        { timestamps: false }
      );
    } catch (err) {
      // A failed release expires automatically.
      console.error('Could not release ingestion lease', { error: err.name });
    }
  }
}

async function renewSourceLease(sourceId, token, session) {
  const now = new Date();
  // Write the lease in the same transaction as the article so an expired worker cannot publish.
  const result = await NewsSource.updateOne({
    _id: sourceId,
    isActive: true,
    'ingestionLease.token': token,
    'ingestionLease.expiresAt': { $gt: now }
  }, {
    $set: { 'ingestionLease.expiresAt': new Date(now.getTime() + LEASE_MS) }
  }, { session, timestamps: false });

  if (!result.matchedCount) throw new ConflictError('Ingestion lease was lost or the source was disabled');
}

module.exports = { withSourceLease, renewSourceLease };
