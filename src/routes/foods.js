const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const express = require('express');
const mongoose = require('mongoose');

const FoodItemListing = require('../models/FoodItemListing');
const User = require('../models/User');
const { authenticate, requireRole } = require('../middleware/auth');
const {
  httpError,
  escapeRegex,
  parseEnumParam,
  parseBoundedInt,
} = require('../utils/validation');
const {
  uploadFoodPhotos,
  renameUploadedPhotos,
  sanitizeId,
  uploadDir,
  UPLOAD_URL_PREFIX,
} = require('../middleware/upload');

const router = express.Router();

const STATUS_TRANSITIONS = {
  available: ['reserved', 'cancelled', 'expired'],
  reserved: ['available', 'picked_up', 'cancelled', 'expired'],
  picked_up: [],
  cancelled: [],
  expired: [],
};

function generateFoodId() {
  return `food_${crypto.randomBytes(4).toString('hex')}`;
}

const EARTH_RADIUS_KM = 6378.1;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const DEFAULT_RADIUS_KM = 5;
const MAX_RADIUS_KM = 100;
const EXPIRY_GRACE_MINUTES = 45;
const NEW_PREVIEW_LIMIT = 20;

function isPresent(value) {
  return value !== undefined && value !== null && value !== '';
}

function isPlainObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseGeoQuery(lat, lng, radiusKm) {
  const hasLat = isPresent(lat);
  const hasLng = isPresent(lng);

  if (!hasLat && !hasLng) return null;

  if (hasLat !== hasLng) {
    throw httpError(400, 'lat and lng must be provided together');
  }

  const latitude = Number(lat);
  const longitude = Number(lng);

  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw httpError(400, 'lat must be a number between -90 and 90');
  }

  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw httpError(400, 'lng must be a number between -180 and 180');
  }

  const radius = isPresent(radiusKm) ? Number(radiusKm) : DEFAULT_RADIUS_KM;

  if (!Number.isFinite(radius) || radius <= 0 || radius > MAX_RADIUS_KM) {
    throw httpError(400, `radiusKm must be a number between 0 and ${MAX_RADIUS_KM}`);
  }

  return { latitude, longitude, radiusKm: radius };
}

function parseDate(value, field) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw httpError(400, `${field} is not a valid date`);
  }
  return date;
}

function parseListingBody(req) {
  if (!req.is('multipart/form-data')) {
    return req.body;
  }

  if (!req.body || !isPresent(req.body.data)) {
    throw httpError(
      400,
      'multipart requests must include a `data` field containing the listing JSON'
    );
  }

  try {
    return JSON.parse(req.body.data);
  } catch {
    throw httpError(400, '`data` must be valid JSON');
  }
}

async function removeUploadedFiles(files) {
  if (!files || files.length === 0) return;

  await Promise.all(files.map((file) => fs.unlink(file.path).catch(() => {})));
}

async function removeListingPhotos(listing) {
  const base = `Image_${sanitizeId(listing.food_id)}`;
  const photoUrls = listing.food_details?.photo_urls || [];

  for (const url of photoUrls) {
    if (typeof url !== 'string' || !url.startsWith(`${UPLOAD_URL_PREFIX}/`)) continue;

    const name = path.basename(url);
    if (!name.startsWith(base)) continue;

    await fs.unlink(path.join(uploadDir, name)).catch((err) => {
      if (err.code !== 'ENOENT') {
        console.error(`Failed to remove uploaded photo ${name}:`, err.message);
      }
    });
  }
}

function buildListingPayload(body, contributorId) {
  const { food_id, created_at, food_details, location } = body || {};

  const details = food_details || {};
  for (const field of ['title', 'category', 'quantity_portions', 'expiry_timestamp']) {
    if (!isPresent(details[field])) {
      throw httpError(400, `food_details.${field} is required`);
    }
  }

  const pickupLocation = location || {};
  if (!isPresent(pickupLocation.location_name)) {
    throw httpError(400, 'location.location_name is required');
  }

  const coordinates = pickupLocation.coordinates || {};
  if (typeof coordinates.latitude !== 'number' || typeof coordinates.longitude !== 'number') {
    throw httpError(400, 'location.coordinates.latitude and longitude are required numbers');
  }

  const expiry = parseDate(
    details.expiry_timestamp,
    'food_details.expiry_timestamp'
  );
  if (expiry.getTime() <= Date.now()) {
    throw httpError(400, 'food_details.expiry_timestamp must be in the future');
  }

  const createdAt = isPresent(created_at) ? parseDate(created_at, 'created_at') : new Date();

  return {
    food_id: isPresent(food_id) ? String(food_id).trim() : generateFoodId(),
    contributor_id: contributorId,
    created_at: createdAt > new Date() ? new Date() : createdAt,
    updated_at: new Date(),

    verification_status: 'pending',
    verification_details: {
      verified_by_admin_id: null,
      verified_at: null,
      rejection_reason: null,
    },

    food_details: {
      title: details.title,
      description: details.description || '',
      category: details.category,
      dietary_tags: Array.isArray(details.dietary_tags) ? details.dietary_tags : [],
      quantity_portions: details.quantity_portions,
      quantity_unit: isPresent(details.quantity_unit)
        ? String(details.quantity_unit).trim()
        : 'porsi',
      expiry_timestamp: expiry,
      photo_urls: Array.isArray(details.photo_urls) ? details.photo_urls : [],
    },

    location: {
      location_name: pickupLocation.location_name,
      address_text: pickupLocation.address_text || '',
      coordinates: {
        latitude: coordinates.latitude,
        longitude: coordinates.longitude,
      },
      pickup_notes: pickupLocation.pickup_notes || '',
      external_map_url:
        pickupLocation.external_map_url ||
        `https://maps.google.com/?q=${coordinates.latitude},${coordinates.longitude}`,
    },

    status: 'available',
  };
}

async function findActiveListing(identifier) {
  const byFoodId = await FoodItemListing.findOne({ food_id: identifier });
  if (byFoodId) return byFoodId;

  if (mongoose.isValidObjectId(identifier)) {
    return FoodItemListing.findById(identifier);
  }

  return null;
}

async function findListingForRead(identifier) {
  const active = await findActiveListing(identifier);
  if (active) return active;

  const archivedByFoodId = await FoodItemListing.Expired.findOne({ food_id: identifier });
  if (archivedByFoodId) return archivedByFoodId;

  if (mongoose.isValidObjectId(identifier)) {
    return FoodItemListing.Expired.findById(identifier);
  }

  return null;
}

function assertOwner(req, listing) {
  if (listing.contributor_id !== req.user.user_id) {
    throw httpError(403, 'You can only change your own listings');
  }
}

function canViewListing(user, listing) {
  return (
    listing.verification_status === 'approved' ||
    user.role === 'admin' ||
    listing.contributor_id === user.user_id
  );
}

router.get('/', authenticate, async (req, res) => {
  await FoodItemListing.expireStale();

  const { status, verification_status, contributor_id, category, q, lat, lng, radiusKm } =
    req.query;

  const filter = {};

  filter.status =
    parseEnumParam(status, FoodItemListing.STATUSES, 'status') || 'available';

  if (req.user.role === 'admin') {
    filter.verification_status =
      parseEnumParam(
        verification_status,
        FoodItemListing.VERIFICATION_STATUSES,
        'verification_status'
      ) || { $ne: 'rejected' };
  } else {
    filter.verification_status = 'approved';
  }

  if (isPresent(contributor_id)) {
    filter.contributor_id = String(contributor_id).trim();
  }

  if (isPresent(category)) {
    filter['food_details.category'] = new RegExp(`^${escapeRegex(category)}$`, 'i');
  }

  const needle = isPresent(q) ? String(q).trim() : '';
  if (needle) {
    const pattern = new RegExp(escapeRegex(needle), 'i');
    filter.$or = [
      { 'food_details.title': pattern },
      { 'food_details.description': pattern },
    ];
  }

  const geo = parseGeoQuery(lat, lng, radiusKm);

  const limit = parseBoundedInt(req.query.limit, DEFAULT_LIMIT, 1, MAX_LIMIT);
  const page = parseBoundedInt(req.query.page, 1, 1, Number.MAX_SAFE_INTEGER);

  const pageFilter = { ...filter };
  const countFilter = { ...filter };

  if (geo) {
    const point = { type: 'Point', coordinates: [geo.longitude, geo.latitude] };

    pageFilter['location.geo'] = {
      $near: { $geometry: point, $maxDistance: geo.radiusKm * 1000 },
    };

    countFilter['location.geo'] = {
      $geoWithin: {
        $centerSphere: [
          [geo.longitude, geo.latitude],
          geo.radiusKm / EARTH_RADIUS_KM,
        ],
      },
    };
  }

  const findQuery = FoodItemListing.find(pageFilter)
    .skip((page - 1) * limit)
    .limit(limit);

  if (!geo) findQuery.sort({ created_at: -1 });

  const [listings, total] = await Promise.all([
    findQuery,
    FoodItemListing.countDocuments(countFilter),
  ]);

  res.json({
    count: listings.length,
    total,
    page,
    limit,
    hasMore: page * limit < total,
    data: listings.map((listing) => listing.toPublic()),
  });
});

async function withContributor(listing) {
  const owner = await User.findOne({ user_id: listing.contributor_id });

  return {
    ...listing.toPublic(),
    contributor: owner ? owner.toContributor() : null,
  };
}

router.get('/new', authenticate, async (req, res) => {
  const now = new Date();

  await FoodItemListing.expireStale(now);

  const geo = parseGeoQuery(req.query.lat, req.query.lng, req.query.radiusKm);

  if (!geo) {
    throw httpError(400, 'lat and lng are required');
  }

  const cursor = isPresent(req.query.since)
    ? parseDate(req.query.since, 'since')
    : now;

  const filter = {
    contributor_id: { $ne: req.user.user_id },
    status: 'available',
    verification_status: 'approved',
    'verification_details.verified_at': { $gt: cursor },
    'food_details.expiry_timestamp': {
      $gt: new Date(now.getTime() + EXPIRY_GRACE_MINUTES * 60 * 1000),
    },
    'location.geo': {
      $geoWithin: {
        $centerSphere: [
          [geo.longitude, geo.latitude],
          geo.radiusKm / EARTH_RADIUS_KM,
        ],
      },
    },
  };

  const [listings, count] = await Promise.all([
    FoodItemListing.find(filter)
      .sort({ 'verification_details.verified_at': -1 })
      .limit(NEW_PREVIEW_LIMIT)
      .select(
        'food_id created_at food_details.title food_details.quantity_portions food_details.quantity_unit'
      ),
    FoodItemListing.countDocuments(filter),
  ]);

  res.json({
    server_time: now.toISOString(),
    count,
    items: listings.map((listing) => ({
      food_id: listing.food_id,
      title: listing.food_details?.title,
      quantity_portions: listing.food_details?.quantity_portions,
      quantity_unit: listing.food_details?.quantity_unit || 'porsi',
      created_at: listing.created_at ? listing.created_at.toISOString() : null,
    })),
  });
});

router.get('/:id', authenticate, async (req, res, next) => {
  await FoodItemListing.expireStale();

  const listing = await findListingForRead(req.params.id);

  if (!listing || !canViewListing(req.user, listing)) {
    return next(httpError(404, 'Food listing not found'));
  }

  res.json({ data: await withContributor(listing) });
});

router.post('/', authenticate, uploadFoodPhotos.array('photos', 5), async (req, res, next) => {
  try {
    const payload = buildListingPayload(parseListingBody(req), req.user.user_id);

    const [activeMatch, archivedMatch] = await Promise.all([
      FoodItemListing.exists({ food_id: payload.food_id }),
      FoodItemListing.Expired.exists({ food_id: payload.food_id }),
    ]);

    if (activeMatch || archivedMatch) {
      throw httpError(409, 'food_id is already registered');
    }

    await renameUploadedPhotos(req.files, payload.food_id);

    const uploadedPhotoUrls = (req.files || []).map(
      (file) => `${UPLOAD_URL_PREFIX}/${file.filename}`
    );

    payload.food_details.photo_urls = [
      ...payload.food_details.photo_urls,
      ...uploadedPhotoUrls,
    ];

    const listing = await FoodItemListing.create(payload);
    res.status(201).json({ data: listing.toPublic() });
  } catch (err) {
    await removeUploadedFiles(req.files);

    if (err.code === 11000) {
      return next(httpError(409, 'food_id is already registered'));
    }

    next(err);
  }
});

router.patch('/:id/status', authenticate, async (req, res, next) => {
  await FoodItemListing.expireStale();

  const listing = await findActiveListing(req.params.id);

  if (!listing) {
    return next(httpError(404, 'Food listing not found'));
  }

  assertOwner(req, listing);

  const { status } = req.body || {};

  if (!isPresent(status)) {
    return next(httpError(400, 'status is required'));
  }

  if (status === listing.status) {
    return res.json({ data: listing.toPublic() });
  }

  const allowed = STATUS_TRANSITIONS[listing.status] || [];
  if (!allowed.includes(status)) {
    return next(
      httpError(400, `status cannot change from ${listing.status} to ${status}`)
    );
  }

  listing.status = status;
  listing.updated_at = new Date();
  await listing.save();

  res.json({ data: listing.toPublic() });
});

router.patch('/:id/verify', authenticate, requireRole('admin'), async (req, res, next) => {
  await FoodItemListing.expireStale();

  const listing = await findActiveListing(req.params.id);

  if (!listing) {
    return next(httpError(404, 'Food listing not found'));
  }

  const { decision, reason } = req.body || {};

  if (!['approved', 'rejected'].includes(decision)) {
    return next(httpError(400, 'decision must be approved or rejected'));
  }

  if (decision === 'rejected' && !isPresent(reason)) {
    return next(httpError(400, 'reason is required when rejecting a listing'));
  }

  listing.verification_status = decision;
  listing.verification_details = {
    verified_by_admin_id: req.user.user_id,
    verified_at: new Date(),
    rejection_reason: decision === 'rejected' ? String(reason).trim() : null,
  };
  listing.updated_at = new Date();
  await listing.save();

  res.json({ data: await withContributor(listing) });
});

router.patch('/:id', authenticate, async (req, res, next) => {
  await FoodItemListing.expireStale();

  const listing = await findActiveListing(req.params.id);

  if (!listing) {
    return next(httpError(404, 'Food listing not found'));
  }

  assertOwner(req, listing);

  const { food_details, location } = req.body || {};

  if (food_details !== undefined && !isPlainObject(food_details)) {
    return next(httpError(400, 'food_details must be an object'));
  }

  if (location !== undefined && !isPlainObject(location)) {
    return next(httpError(400, 'location must be an object'));
  }

  if (food_details !== undefined && isPresent(food_details.expiry_timestamp)) {
    const expiry = parseDate(
      food_details.expiry_timestamp,
      'food_details.expiry_timestamp'
    );

    if (expiry.getTime() <= Date.now()) {
      return next(
        httpError(400, 'food_details.expiry_timestamp must be in the future')
      );
    }
  }

  if (food_details !== undefined) listing.food_details = food_details;
  if (location !== undefined) listing.location = location;

  listing.updated_at = new Date();
  await listing.save();

  res.json({ data: listing.toPublic() });
});

router.delete('/:id', authenticate, async (req, res, next) => {
  await FoodItemListing.expireStale();

  const listing = await findActiveListing(req.params.id);

  if (!listing) {
    return next(httpError(404, 'Food listing not found'));
  }

  assertOwner(req, listing);

  await listing.deleteOne();
  await removeListingPhotos(listing);

  res.status(204).send();
});

module.exports = router;
