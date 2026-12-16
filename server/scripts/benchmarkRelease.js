const os = require('node:os');
const mongoose = require('mongoose');
const { MongoMemoryReplSet } = require('mongodb-memory-server');
const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Story = require('../src/models/Story');
const NewsSource = require('../src/models/NewsSource');
const generateToken = require('../src/utils/generateToken');
const { importArticle } = require('../src/services/ingestionService');

const storyCount = 1000;
const recentCount = 500;
const samples = 30;

function p95(times) {
  const sorted = [...times].sort((a, b) => a - b);
  return Math.round(sorted[Math.ceil(sorted.length * 0.95) - 1]);
}

async function benchmark() {
  process.env.JWT_SECRET = 'temporary-benchmark-fixture';
  const fixture = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
  try {
    await mongoose.connect(fixture.getUri());
    const date = new Date('2025-01-10T08:00:00Z');
    const older = new Date('2024-12-01T08:00:00Z');
    const title = 'Riverside flood evacuation';
    await Story.insertMany(Array.from({ length: storyCount }, (_, index) => ({
      title: index === 0 ? title : 'Riverside school board meeting ' + index,
      firstSeenAt: index < recentCount ? date : older,
      latestPublishedAt: index < recentCount ? date : older,
      lastActivityAt: index < recentCount ? date : older
    })));

    const source = await NewsSource.create({ name: 'Northbank', type: 'Manual', originGroup: 'Northbank' });
    const reader = await User.create({ name: 'Benchmark Reader', email: 'benchmark@example.test', password: 'fixture-only' });
    const token = generateToken(reader._id, reader.role);
    const load = () => request(app).get('/api/stories').set('Authorization', 'Bearer ' + token).expect(200);
    const ingest = (index) => importArticle(source.id, {
      title, url: 'https://example.test/fixture-' + index,
      content: 'Riverside officials confirmed 24 households evacuated on 2025-01-10.',
      publishedDate: date
    });

    await load();
    await ingest(0);
    const feed = [];
    const processing = [];
    for (let index = 1; index <= samples; index++) {
      let start = performance.now();
      const response = await load();
      feed.push(performance.now() - start);
      if (response.body.pagination.totalItems !== storyCount) throw new Error('Unexpected story count');
      start = performance.now();
      const result = await ingest(index);
      processing.push(performance.now() - start);
      if (result.saved !== 1) throw new Error('Expected the benchmark article to be saved');
    }
    console.log(JSON.stringify({
      platform: os.platform(), node: process.version, cpu: os.cpus()[0]?.model,
      stories: storyCount, eligibleCandidates: recentCount, samples,
      feedP95Ms: p95(feed), processingP95Ms: p95(processing)
    }, null, 2));
  } finally {
    await mongoose.disconnect();
    await fixture.stop();
  }
}

benchmark().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
