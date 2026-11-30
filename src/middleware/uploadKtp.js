const crypto = require('crypto');
const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const multer = require('multer');

const PRIVATE_ROOT = path.join(__dirname, '..', '..', 'private_uploads');
const ktpDir = path.join(PRIVATE_ROOT, 'ktp');

const MAX_FILE_SIZE = 5 * 1024 * 1024;

const MIME_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const KTP_FILENAME_PATTERN = /^ktp_[A-Za-z0-9_-]{1,64}_[0-9a-f]{8}\.(jpg|png|webp)$/;

function sanitizeId(value) {
  const cleaned = String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64);

  return cleaned || 'unknown';
}

function isKtpFilename(name) {
  return typeof name === 'string' && KTP_FILENAME_PATTERN.test(name);
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.mkdir(ktpDir, { recursive: true }, (err) => cb(err, ktpDir));
  },
  filename: (req, file, cb) => {
    const extension = MIME_EXTENSIONS[file.mimetype];
    const owner = sanitizeId(req.user ? req.user.user_id : 'user');
    cb(null, `ktp_${owner}_${crypto.randomBytes(4).toString('hex')}${extension}`);
  },
});

function fileFilter(req, file, cb) {
  if (!MIME_EXTENSIONS[file.mimetype]) {
    const error = new Error('KTP must be a JPEG, PNG or WEBP image');
    error.status = 400;
    return cb(error);
  }

  cb(null, true);
}

const uploadKtp = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1,
  },
});

async function removeKtpFile(name) {
  if (!isKtpFilename(name)) return false;

  await fsp.rm(path.join(ktpDir, name), { force: true });
  return true;
}

module.exports = {
  uploadKtp,
  removeKtpFile,
  isKtpFilename,
  sanitizeId,
  ktpDir,
  MIME_EXTENSIONS,
  KTP_FILENAME_PATTERN,
};
