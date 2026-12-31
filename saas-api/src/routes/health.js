'use strict';

const express = require('express');
const router = express.Router();
const { withMaster } = require('../config/db');
const { env } = require('../config/env');

router.get('/', async (req, res, next) => {
  try {
    if (!env.databaseUrl) {
      return res.json({
        status: 'ok',
        database: 'unconfigured',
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
      database: 'connected',
      dbName: row.db_name,
      serverTime: row.server_time,
      isolation: 'schema-per-tenant',
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
