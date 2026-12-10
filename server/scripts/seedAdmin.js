/**
 * Usage: node scripts/seedAdmin.js
 * Creates the first Admin account from env vars (or defaults).
 * Safe to run multiple times — skips if the email already exists.
 */
require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const User = require('../src/models/User');

const NAME = process.env.SEED_ADMIN_NAME || 'Admin';
const EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@news-platform.local';
const PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'ChangeMe123!';

(async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);

    const existing = await User.findOne({ email: EMAIL });
    if (existing) {
      console.log(`Admin already exists: ${EMAIL}`);
      process.exit(0);
    }

    await User.create({ name: NAME, email: EMAIL, password: PASSWORD, role: 'Admin' });
    console.log(`Admin created: ${EMAIL}  (password: ${PASSWORD})`);
    console.log('Change this password immediately after first login.');
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err.message);
    process.exit(1);
  }
})();
