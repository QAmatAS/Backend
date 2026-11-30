const mongoose = require('mongoose');

const User = require('../models/User');
const { verifyToken } = require('../config/jwt');
const { httpError } = require('../utils/validation');

function extractToken(req) {
  const header = req.get('authorization');
  if (!header) return null;

  const match = /^Bearer\s+(\S+)$/i.exec(header.trim());
  return match ? match[1] : null;
}

async function resolveUser(token) {
  let payload;

  try {
    payload = verifyToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw httpError(401, 'Token expired');
    }
    throw httpError(401, 'Invalid token');
  }

  if (!payload.sub || !mongoose.isValidObjectId(payload.sub)) {
    throw httpError(401, 'Invalid token');
  }

  const user = await User.findById(payload.sub);
  if (!user) throw httpError(401, 'Invalid token');

  return user;
}

async function authenticate(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) throw httpError(401, 'Authentication required');

    req.user = await resolveUser(token);
    next();
  } catch (err) {
    next(err);
  }
}

async function optionalAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) return next();

  try {
    req.user = await resolveUser(token);
  } catch (err) {}

  return next();
}

function requireRole(...roles) {
  return function authorize(req, res, next) {
    if (!req.user) return next(httpError(401, 'Authentication required'));
    if (!roles.includes(req.user.role)) return next(httpError(403, 'Forbidden'));
    return next();
  };
}

module.exports = {
  authenticate,
  optionalAuth,
  requireRole,
};
