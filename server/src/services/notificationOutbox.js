const mongoose = require('mongoose');
const User = require('../models/User');
const Follow = require('../models/Follow');
const Notification = require('../models/Notification');
const OutboxEvent = require('../models/OutboxEvent');

async function queueStoryEvent(story, type, message, session, audienceRole) {
  await new OutboxEvent({ type, story: story._id, topic: story.topic ?? "other", message, audienceRole }).save({ session });
}

async function deliverNextEvent() {
  await Promise.all([Follow.init(), Notification.init(), OutboxEvent.init()]);
  return mongoose.connection.transaction(async (session) => {
    const event = await OutboxEvent.findOne({ processedAt: null }).sort({ createdAt: 1, _id: 1 })
      .session(session).lean();
    if (!event) return null;

    // Claim the event inside the same transaction as its notifications.
    await OutboxEvent.updateOne({ _id: event._id }, { $set: { processedAt: new Date() } }, { session });
    const users = event.audienceRole
      ? await User.distinct('_id', { role: event.audienceRole }).session(session)
      : await Follow.distinct('user', {
      createdAt: { $lte: event.createdAt },
      $or: [{ kind: 'story', target: String(event.story) }, { kind: 'topic', target: event.topic }]
    }).session(session);
    if (users.length) {
      await Notification.bulkWrite(users.map((user) => ({
        updateOne: {
          filter: { user, event: event._id },
          update: { $setOnInsert: {
            user, event: event._id, type: event.type, message: event.message,
            relatedStory: event.story, isRead: false, createdAt: event.createdAt, updatedAt: event.createdAt
          } },
          upsert: true,
          timestamps: false
        }
      })), { session });
    }
    const notifications = users.length ? await Notification.find({ event: event._id })
      .select('user').session(session).lean() : [];
    return {
      eventId: String(event._id),
      storyId: String(event.story),
      notifications: notifications.map(({ _id, user }) => ({ id: String(_id), userId: String(user) }))
    };
  });
}

function startOutboxWorker(onDelivered, intervalMs = 1000) {
  let stopped = false;
  let timer;
  let active;
  const tick = () => {
    active = (async () => {
      try {
        for (let i = 0; i < 20 && !stopped; i++) {
          const delivery = await deliverNextEvent();
          if (!delivery) break;
          onDelivered(delivery);
        }
      } catch (error) {
        console.error('Notification delivery failed', { error: error.name });
      } finally {
        if (!stopped) timer = setTimeout(tick, intervalMs);
      }
    })();
  };
  timer = setTimeout(tick, intervalMs);
  return async () => {
    stopped = true;
    clearTimeout(timer);
    await active;
  };
}

module.exports = { queueStoryEvent, deliverNextEvent, startOutboxWorker };
