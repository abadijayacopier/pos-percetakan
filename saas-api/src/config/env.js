'use strict';

require('dotenv').config();

const isProd = process.env.NODE_ENV === 'production';

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd,
  port: Number(process.env.PORT || 5005),
  databaseUrl: process.env.DATABASE_URL || '',
  jwtSecret: process.env.JWT_SECRET || (isProd ? '' : 'dev_only_pos_percetakan_jwt_secret_change_me'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  cloudinaryCloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
  cloudinaryUploadPreset: process.env.CLOUDINARY_UPLOAD_PRESET || '',
  blobReadWriteToken: process.env.BLOB_READ_WRITE_TOKEN || '',
  waProvider: process.env.WA_GATEWAY_PROVIDER || 'fonnte',
  waToken: process.env.WA_GATEWAY_TOKEN || '',
};

function assertRequiredConfig() {
  if (!env.databaseUrl) {
    throw new Error('DATABASE_URL (Neon PostgreSQL) wajib diisi di Environment Variables.');
  }
  if (env.isProd && env.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET wajib diisi minimal 32 karakter di production.');
  }
}

module.exports = { env, assertRequiredConfig };
