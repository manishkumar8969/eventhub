const bcrypt = require('bcryptjs');
const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const ROLES = require('../constants/roles');

const seedAdmin = async () => {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  const name = (process.env.ADMIN_NAME || 'EventHub Admin').trim();

  if (!email || !password || password.length < 8) {
    throw new Error(
      'ADMIN_EMAIL and ADMIN_PASSWORD (min 8 chars) environment variables are required'
    );
  }

  await connectDB();

  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const existing = await User.findOne({ email });

    if (existing) {
      existing.name = name;
      existing.passwordHash = passwordHash;
      existing.role = ROLES.ADMIN;
      await existing.save();
      console.log(`Updated admin account for ${email}`);
    } else {
      await User.create({
        name,
        email,
        passwordHash,
        role: ROLES.ADMIN,
      });
      console.log(`Created admin account for ${email}`);
    }
  } finally {
    await disconnectDB();
  }
};

if (require.main === module) {
  seedAdmin().catch((err) => {
    console.error('Admin seed failed:', err.message);
    process.exit(1);
  });
}

module.exports = seedAdmin;
