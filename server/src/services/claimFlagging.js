const mongoose = require('mongoose');
const Claim = require('../models/Claim');
const ClaimFlag = require('../models/ClaimFlag');
const FlagQuota = require('../models/FlagQuota');
const { ConflictError, NotFoundError, RateLimitError } = require('../utils/errors');

const DAILY_LIMIT = 5;

async function flagClaim(claimId, userId, reason, now = new Date()) {
  const day = now.toISOString().slice(0, 10);
  const start = new Date(day + 'T00:00:00Z');
  const end = new Date(start.getTime() + 86_400_000);
  const quotaId = String(userId) + ':' + day;
  await Promise.all([ClaimFlag.init(), FlagQuota.init()]);
  try {
    await FlagQuota.updateOne({ _id: quotaId }, { $setOnInsert: { count: 0 } }, { upsert: true });
  } catch (error) {
    if (error.code !== 11000) throw error;
  }

  try {
    return await mongoose.connection.transaction(async (session) => {
      const claim = await Claim.findById(claimId).session(session);
      if (!claim) throw new NotFoundError('Claim not found');
      const previous = await ClaimFlag.exists({ claim: claimId, user: userId }).session(session);
      if (previous || claim.flags.some((flag) => flag.user.equals(userId))) {
        throw new ConflictError('You already flagged this claim');
      }

      const [legacy] = await Claim.aggregate([
        { $match: { flags: { $elemMatch: { user: userId, flaggedAt: { $gte: start, $lt: end } } } } },
        { $unwind: '$flags' },
        { $match: { 'flags.user': userId, 'flags.flaggedAt': { $gte: start, $lt: end } } },
        { $count: 'count' }
      ]).session(session);
      const quota = await FlagQuota.updateOne(
        { _id: quotaId, count: { $lt: DAILY_LIMIT - (legacy?.count ?? 0) } },
        { $inc: { count: 1 } },
        { session }
      );
      if (!quota.matchedCount) throw new RateLimitError('Daily flag limit reached (5 flags per UTC day)');

      await new ClaimFlag({ claim: claimId, user: userId, reason, createdAt: now }).save({ session });
      const updated = await Claim.findByIdAndUpdate(claimId, { $inc: { flagCount: 1 } }, {
        session, returnDocument: 'after'
      });
      return updated.flagCount;
    });
  } catch (error) {
    if (error.code === 11000) throw new ConflictError('You already flagged this claim');
    throw error;
  }
}

module.exports = { flagClaim };
