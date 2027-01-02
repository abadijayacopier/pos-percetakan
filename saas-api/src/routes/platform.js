'use strict';

const express = require('express');
const router = express.Router();
const { withMaster } = require('../config/db');
const { ensureMasterSchema } = require('../db/schemaManager');
const { env } = require('../config/env');

const DEFAULT_CONFIG = {
  platformName: 'POS Percetakan SaaS',
  deploymentMode: 'cloud_saas',
  apiBaseUrl: 'https://abadijaya-flax.vercel.app',
  vpsBaseUrl: '',
  activeApiUrl: 'https://abadijaya-flax.vercel.app',
  showServerConfigOnLogin: false,
  defaultTrialDays: 14,
  maintenanceMode: false,
  announcementBanner: '',
};

async function loadPlatformConfig(client) {
  await ensureMasterSchema(client);
  const r = await client.query('SELECT key, value FROM public.platform_settings');
  const map = {};
  for (const row of r.rows) {
    map[row.key] = row.value;
  }

  const deploymentMode = map.deployment_mode || DEFAULT_CONFIG.deploymentMode;
  const apiBaseUrl = map.api_base_url || DEFAULT_CONFIG.apiBaseUrl;
  const vpsBaseUrl = map.vps_base_url || '';
  const activeApiUrl =
    deploymentMode === 'vps' && vpsBaseUrl ? vpsBaseUrl : apiBaseUrl;

  return {
    platformName: map.platform_name || DEFAULT_CONFIG.platformName,
    deploymentMode,
    apiBaseUrl,
    vpsBaseUrl,
    activeApiUrl,
    showServerConfigOnLogin: map.show_server_config_on_login === 'true',
    defaultTrialDays: Number(map.default_trial_days || 14),
    maintenanceMode: map.maintenance_mode === 'true',
    announcementBanner: map.announcement_banner || '',
  };
}

// GET /api/platform/config - Public non-sensitive config for Web & Android APK
router.get('/config', async (_req, res, next) => {
  try {
    if (!env.databaseUrl) {
      return res.json(DEFAULT_CONFIG);
    }
    const config = await withMaster((client) => loadPlatformConfig(client));
    return res.json(config);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
module.exports.loadPlatformConfig = loadPlatformConfig;
