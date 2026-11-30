require('dotenv').config();

const mongoose = require('mongoose');

const { connectDB } = require('./config/db');
const FoodItemListing = require('./models/FoodItemListing');

async function migrate() {
  await connectDB();

  const missing = await FoodItemListing.collection
    .find({ 'location.geo': { $exists: false } })
    .toArray();

  let updated = 0;

  for (const doc of missing) {
    const coordinates = doc.location && doc.location.coordinates;

    if (
      !coordinates ||
      typeof coordinates.latitude !== 'number' ||
      typeof coordinates.longitude !== 'number'
    ) {
      console.warn(`skipped ${doc.food_id}: no usable coordinates`);
      continue;
    }

    await FoodItemListing.collection.updateOne(
      { _id: doc._id },
      {
        $set: {
          'location.geo': {
            type: 'Point',
            coordinates: [coordinates.longitude, coordinates.latitude],
          },
        },
      }
    );

    updated += 1;
  }

  await FoodItemListing.syncIndexes();

  console.log(`\nBackfilled geo for ${updated} of ${missing.length} listing(s). Indexes synced.`);
  await mongoose.disconnect();
}

migrate().catch(async (err) => {
  console.error('Geo migration failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
