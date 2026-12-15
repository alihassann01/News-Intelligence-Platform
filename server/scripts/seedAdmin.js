require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../src/models/User');

async function seedAdmin() {
  const required = ['MONGODB_URI', 'SEED_ADMIN_NAME', 'SEED_ADMIN_EMAIL', 'SEED_ADMIN_PASSWORD'];
  const missing = required.filter((key) => !process.env[key]?.trim());
  if (missing.length > 0) {
    console.error('Admin seed requires these environment variables:', missing.join(', '));
    process.exitCode = 1;
    return;
  }

  const name = process.env.SEED_ADMIN_NAME.trim();
  const email = process.env.SEED_ADMIN_EMAIL.trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD;

  try {
    await mongoose.connect(process.env.MONGODB_URI);
    const existing = await User.findOne({ email });
    if (existing?.role === 'Admin') {
      console.log('Admin account already exists.');
      return;
    }
    if (existing) {
      console.error('Admin seed email is already used by a non-Admin account.');
      process.exitCode = 1;
      return;
    }
    await User.create({ name, email, password, role: 'Admin' });
    console.log('Admin account created.');
  } finally {
    await mongoose.disconnect();
  }
}

seedAdmin().catch(() => {
  console.error('Admin seed failed. Check the database connection and account settings.');
  process.exitCode = 1;
});
