'use strict';

const express = require('express');
const router = express.Router();
const { verifyToken } = require('../middleware/auth');
const { env } = require('../config/env');

// GET /api/uploads/config - Exposes public cloud upload configuration (no secret keys!)
router.get('/config', verifyToken, (req, res) => {
  const provider = env.cloudinaryCloudName
    ? 'cloudinary'
    : env.blobReadWriteToken
      ? 'vercel-blob'
      : 'unconfigured';

  return res.json({
    provider,
    cloudinary:
      provider === 'cloudinary'
        ? {
            cloudName: env.cloudinaryCloudName,
            uploadPreset: env.cloudinaryUploadPreset,
            folder: `pos-percetakan/${req.user.shopCode}`,
          }
        : null,
    message:
      provider === 'unconfigured'
        ? 'Cloud storage belum dikonfigurasi. Isi CLOUDINARY_CLOUD_NAME atau BLOB_READ_WRITE_TOKEN di Vercel.'
        : 'Cloud storage siap digunakan.',
  });
});

module.exports = router;
