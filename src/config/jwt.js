const jwt = require('jsonwebtoken');

const DEV_SECRET = 'dev-only-insecure-secret';
const EXAMPLE_SECRET = 'change-me-to-a-long-random-string';

function getJwtSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;

  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET must be set in production');
  }

  return DEV_SECRET;
}

function getJwtExpiresIn() {
  return process.env.JWT_EXPIRES_IN || '1d';
}

function warnIfPublicSecret() {
  const secret = process.env.JWT_SECRET;

  if (!secret || secret === DEV_SECRET || secret === EXAMPLE_SECRET) {
    console.warn(
      'WARNING: JWT_SECRET is missing or still a placeholder from the repository. ' +
        'Anyone can forge login tokens while the API is public. ' +
        'Set a random value in .env (see .env.example).'
    );
  }
}

function assertJwtConfig() {
  if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET must be set in production');
  }

  warnIfPublicSecret();
}

function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), email: user.email },
    getJwtSecret(),
    { expiresIn: getJwtExpiresIn() }
  );
}

function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

module.exports = {
  getJwtSecret,
  getJwtExpiresIn,
  assertJwtConfig,
  signToken,
  verifyToken,
};
