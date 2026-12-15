require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../src/models/User');

async function auditRoles() {
  if (!process.env.MONGODB_URI?.trim()) {
    console.error('MONGODB_URI is required to list privileged accounts.');
    process.exitCode = 1;
    return;
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI, { autoCreate: false, autoIndex: false });
    const accounts = await User.find({ role: { $in: ['Admin', 'Fact-Checker'] } })
      .select('name email role createdAt')
      .sort({ role: 1, email: 1 })
      .lean();
    console.table(accounts.map(({ _id, name, email, role, createdAt }) => ({
      id: _id.toString(), name, email, role, createdAt
    })));
    console.log('Privileged accounts: ' + accounts.length);
  } finally {
    await mongoose.disconnect();
  }
}

auditRoles().catch(() => {
  console.error('Could not list privileged accounts. Check the database connection.');
  process.exitCode = 1;
});
