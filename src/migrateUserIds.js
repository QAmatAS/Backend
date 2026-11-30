require('dotenv').config();

const mongoose = require('mongoose');

const { connectDB } = require('./config/db');
const User = require('./models/User');

async function migrate() {
  await connectDB();

  const users = await User.collection.find({}).toArray();
  let updated = 0;

  for (const user of users) {
    const patch = {};

    if (!user.user_id) patch.user_id = User.generateUserId();
    if (!user.role) patch.role = 'contributor';
    if (!user.personal_info) patch.personal_info = { display_name: user.name || '' };

    if (Object.keys(patch).length === 0) continue;

    await User.collection.updateOne({ _id: user._id }, { $set: patch });
    updated += 1;

    console.log(
      `updated ${user.email}${patch.user_id ? ` -> ${patch.user_id}` : ''}`
    );
  }

  await User.syncIndexes();

  console.log(`\nBackfilled ${updated} of ${users.length} user(s). Indexes synced.`);
  await mongoose.disconnect();
}

migrate().catch(async (err) => {
  console.error('User migration failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
