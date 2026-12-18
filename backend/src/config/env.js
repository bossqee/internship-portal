const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const DEFAULT_JWT_SECRET = 'change_me_to_long_random_secret';
const DEFAULT_ENC_KEY = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const isVercel = Boolean(process.env.VERCEL);

const rawCors = process.env.CORS_ORIGIN || 'http://localhost:3000';
const corsOrigins = rawCors
  .split(',')
  .map((item) => item.trim().replace(/\/+$/, ''))
  .filter(Boolean);

const defaultPublicBase = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : 'http://localhost:4000';

const config = {
  port: Number(process.env.PORT || 4000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isVercel,
  corsOrigin: corsOrigins.length === 1 ? corsOrigins[0] : corsOrigins,
  corsOrigins,
  corsAllowVercelPreviews: process.env.CORS_ALLOW_VERCEL_PREVIEWS === 'true',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'internship',
    ssl: process.env.DB_SSL === 'true',
    sslRejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED !== 'false',
  },
  jwt: {
    secret: process.env.JWT_SECRET || DEFAULT_JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  },
  nationalIdEncKey: process.env.NATIONAL_ID_ENC_KEY || DEFAULT_ENC_KEY,
  webPush: {
    publicKey: process.env.VAPID_PUBLIC_KEY || '',
    privateKey: process.env.VAPID_PRIVATE_KEY || '',
    subject: process.env.VAPID_SUBJECT || 'mailto:dve@ctc.ac.th',
  },
  storage: {
    driver: process.env.STORAGE_DRIVER || 'local',
    localUploadDir: process.env.LOCAL_UPLOAD_DIR
      ? path.resolve(__dirname, '../..', process.env.LOCAL_UPLOAD_DIR)
      : isVercel
      ? '/tmp/uploads'
      : path.resolve(__dirname, '../../uploads'),
    publicBaseUrl: (process.env.PUBLIC_BASE_URL || defaultPublicBase).replace(/\/+$/, ''),
    cloud: {
      endpoint: process.env.CLOUD_STORAGE_ENDPOINT || '',
      bucket: process.env.CLOUD_STORAGE_BUCKET || '',
      key: process.env.CLOUD_STORAGE_KEY || '',
      secret: process.env.CLOUD_STORAGE_SECRET || '',
    },
  },
};

if (config.nodeEnv === 'production') {
  if (config.jwt.secret === DEFAULT_JWT_SECRET) {
    console.warn('[SECURITY WARNING] JWT_SECRET is still using the default placeholder in production!');
  }
  if (config.nationalIdEncKey === DEFAULT_ENC_KEY) {
    console.warn('[SECURITY WARNING] NATIONAL_ID_ENC_KEY is still using the default placeholder in production!');
  }
}

module.exports = config;
