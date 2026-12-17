const request = require('supertest');
const { connect, disconnect, clear } = require('../db');
const app = require('../../src/app');
const User = require('../../src/models/User');
const Story = require('../../src/models/Story');
const Follow = require('../../src/models/Follow');
const Notification = require('../../src/models/Notification');
const OutboxEvent = require('../../src/models/OutboxEvent');
const NewsSource = require('../../src/models/NewsSource');
const generateToken = require('../../src/utils/generateToken');
const { importArticle } = require('../../src/services/ingestionService');
const { deliverNextEvent } = require('../../src/services/notificationOutbox');

let reader;
let other;
let story;
const auth = (user = reader) => 'Bearer ' + generateToken(user._id, user.role);
const follow = (kind, target, user) => request(app).put('/api/follows/' + kind + '/' + target).set('Authorization', auth(user));

beforeAll(() => connect({ replicaSet: true }), 300000);
afterAll(disconnect, 30000);
beforeEach(async () => {
  await clear();
  [reader, other] = await User.create([
    { name: 'Reader One', email: 'one@example.test', password: 'pass123', role: 'Reader' },
    { name: 'Reader Two', email: 'two@example.test', password: 'pass123', role: 'Reader' }
  ]);
  story = await Story.create({ title: 'Riverside flood evacuation', topic: 'public-safety' });
});

test('concurrent follows and repeated removals are idempotent and scoped to the signed-in user', async () => {
  const attempts = await Promise.all([follow('story', story.id), follow('story', story.id)]);
  expect(attempts.map(({ status }) => status)).toEqual([204, 204]);
  expect(await Follow.countDocuments({ user: reader._id })).toBe(1);
  expect((await follow('story', story.id, other)).status).toBe(204);
  for (let i = 0; i < 2; i++) {
    expect((await request(app).delete('/api/follows/story/' + story.id).set('Authorization', auth())).status).toBe(204);
  }
  expect((await request(app).get('/api/follows').set('Authorization', auth())).body.follows).toEqual([]);
  const owned = await request(app).get('/api/follows').set('Authorization', auth(other));
  expect(owned.body.follows).toMatchObject([{ kind: 'story', target: story.id, label: story.title }]);
  expect((await follow('topic', 'made-up')).status).toBe(400);
  expect((await follow('story', '000000000000000000000001')).status).toBe(404);
});

test('retries and overlapping story and topic follows deliver one notification per recipient', async () => {
  await follow('story', story.id);
  await follow('topic', story.topic);
  const event = await OutboxEvent.create({ story: story._id, topic: story.topic, type: 'CLAIM_VERDICT', message: 'Verified verdict' });
  await follow('story', story.id, other);
  const deliveries = await Promise.all([deliverNextEvent(), deliverNextEvent()]);
  expect(deliveries.filter(Boolean)).toHaveLength(1);
  expect(deliveries.find(Boolean).notifications).toMatchObject([{ userId: reader.id }]);

  await OutboxEvent.updateOne({ _id: event._id }, { $set: { processedAt: null } });
  await deliverNextEvent();
  expect(await Notification.countDocuments({ event: event._id })).toBe(1);
  const response = await request(app).get('/api/notifications').set('Authorization', auth());
  expect(response.body.notifications).toMatchObject([{ storyId: story.id, isRead: false }]);
  const id = response.body.notifications[0].id;
  expect((await request(app).patch('/api/notifications/' + id + '/read').set('Authorization', auth(other))).status).toBe(404);
  await request(app).patch('/api/notifications/read-all').set('Authorization', auth(other)).expect(204);
  expect((await request(app).get('/api/notifications/unread-count').set('Authorization', auth())).body.unreadCount).toBe(1);
  await request(app).patch('/api/notifications/' + id + '/read').set('Authorization', auth()).expect(204);
  await request(app).patch('/api/notifications/' + id + '/read').set('Authorization', auth()).expect(204);
  expect((await request(app).get('/api/notifications/unread-count').set('Authorization', auth())).body.unreadCount).toBe(0);
});

test('real article imports enqueue meaningful story and conflict events without duplicating replays', async () => {
  const [first, second] = await NewsSource.create([
    { name: 'Northbank', originGroup: 'Northbank', type: 'Manual' },
    { name: 'Harbor', originGroup: 'Harbor', type: 'Manual' }
  ]);
  const input = {
    title: 'Riverside flood evacuation update',
    content: 'Riverside officials confirmed 24 households evacuated on 2025-01-10.',
    url: 'https://example.test/northbank',
    publishedDate: '2025-01-10T08:00:00Z'
  };
  await importArticle(first.id, input);
  await importArticle(first.id, input);
  await importArticle(second.id, { ...input, url: 'https://example.test/harbor', content: input.content.replace('24', '31') });
  const events = await OutboxEvent.find().lean();
  expect(events.map(({ type }) => type).sort()).toEqual(['CLAIM_CONFLICT', 'NEW_STORY', 'STORY_UPDATE']);
  expect(new Set(events.map(({ story }) => String(story))).size).toBe(1);
});

test('notification pages are private, ordered, and authenticated', async () => {
  const ids = await Notification.create(Array.from({ length: 21 }, (_, index) => ({
    type: 'SYSTEM', user: reader._id, message: 'Message ' + index,
    createdAt: new Date(Date.UTC(2025, 0, index + 1))
  })));
  await Notification.create({ type: 'SYSTEM', user: other._id, message: 'Different account' });
  await request(app).get('/api/notifications').expect(401);
  const fetchPage = (page) => request(app).get('/api/notifications').query({ page }).set('Authorization', auth());
  const first = await fetchPage(1);
  expect(first.body.pagination).toEqual({ currentPage: 1, totalItems: 21, totalPages: 2 });
  expect(first.body.notifications[0].id).toBe(ids[20].id);
  expect((await fetchPage(2)).body.notifications.map(({ id }) => id)).toEqual([ids[0].id]);
  await request(app).patch('/api/notifications/read-all').set('Authorization', auth()).expect(204);
  expect(await Notification.countDocuments({ user: reader._id, isRead: false })).toBe(0);
  expect(await Notification.countDocuments({ user: other._id, isRead: false })).toBe(1);
});
