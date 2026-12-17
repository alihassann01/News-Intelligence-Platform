require('dotenv').config();
const mongoose = require('mongoose');
const { createServer } = require('node:http');
const app = require('./app');
const connectDB = require('./config/database');
const readIngestionSchedule = require('./config/ingestionSchedule');
const { startOutboxWorker } = require('./services/notificationOutbox');
const { attachLiveUpdates } = require('./services/liveUpdates');
const { startIngestionScheduler } = require('./services/ingestionScheduler');

const { startEditorialWorker } = require('./services/editorialWorker');

async function start() {
  if (!process.env.JWT_SECRET?.trim()) throw new Error('JWT_SECRET is required to start the API');
  const schedule = readIngestionSchedule();
  await connectDB();
  const port = process.env.PORT || 5000;
  const server = createServer(app);
  const live = attachLiveUpdates(server);
  const stopOutbox = startOutboxWorker(live.publish);
  server.listen(port, () => console.log('Server running on port ' + server.address().port));
  const stopEditorial = startEditorialWorker();
  const stopScheduler = startIngestionScheduler(schedule);

  let closing = false;
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    try {
      await Promise.all([stopScheduler(), stopEditorial(), stopOutbox(), live.close()]);
      await mongoose.disconnect();
    } catch {
      console.error('Could not shut down cleanly');
      process.exitCode = 1;
    }
  };

  server.once('error', () => {
    console.error('Could not bind the API port');
    process.exitCode = 1;
    void shutdown();
  });
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
