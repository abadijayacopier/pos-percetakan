'use strict';

const express = require('express');
const router = express.Router();
const { withMaster } = require('../config/db');
const { env } = require('../config/env');

async function healthCheckHandler(_req, res, next) {
  try {
    if (!env.databaseUrl) {
      return res.json({
        status: 'ok',
        connected: false,
        database: 'unconfigured',
        dbType: 'postgres',
        dbMode: 'saas',
        message: 'API berjalan, tetapi DATABASE_URL (Neon) belum diset.',
        timestamp: new Date().toISOString(),
      });
    }

    const row = await withMaster(async (client) => {
      const result = await client.query('SELECT NOW() AS server_time, current_database() AS db_name');
      return result.rows[0];
    });

    return res.json({
      status: 'ok',
      connected: true,
      database: 'connected',
      dbType: 'postgres',
      dbMode: 'saas',
      dbName: row.db_name,
      serverTime: row.server_time,
      isolation: 'schema-per-tenant',
    });
  } catch (err) {
    return next(err);
  }
}

router.get('/', healthCheckHandler);
router.get('/ping', healthCheckHandler);
router.get('/db-status', healthCheckHandler);

module.exports = router;
