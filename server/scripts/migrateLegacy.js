const { resolve } = require('node:path');
const { parseArgs } = require('node:util');
const mongoose = require('mongoose');

async function main() {
  const { values } = parseArgs({
    options: {
      apply: { type: 'boolean' },
      after: { type: 'string' },
      limit: { type: 'string', default: '100' }
    }
  });
  const limit = Number(values.limit);
  if (!Number.isInteger(limit) || limit < 1 || limit > 1000 ||
      (values.after && !mongoose.isObjectIdOrHexString(values.after))) {
    throw new Error('Use --limit 1 through 1000 and an ObjectId for --after.');
  }
  require('dotenv').config({ path: resolve(__dirname, '../.env'), quiet: true });
  if (!process.env.MONGODB_URI?.trim()) throw new Error('MONGODB_URI must point to the database copy to inspect.');
  mongoose.set('autoCreate', false);
  mongoose.set('autoIndex', false);

  const { migrateLegacyBatch } = require('../src/services/releaseMigration');
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const report = await migrateLegacyBatch({ apply: values.apply, after: values.after?.toLowerCase(), limit });
    console.log(JSON.stringify(report, null, 2));
    if (report.blockers.length || report.failedId) process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

main().catch(() => {
  console.error('Migration could not run. Check the arguments, database connection, and replica set configuration.');
  process.exitCode = 1;
});
