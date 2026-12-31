'use strict';

const express = require('express');
const { z } = require('zod');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken } = require('../middleware/auth');

// GET /api/settings/public
router.get('/public', async (_req, res) => {
  return res.json([
    { key: 'store_name', value: 'POS Abadi Jaya' },
    { key: 'currency', value: 'IDR' },
  ]);
});

// GET /api/settings/license
router.get('/license', verifyToken, async (_req, res) => {
  return res.json({
    isValid: true,
    isTrial: false,
    isSaaS: true,
    plan: 'saas',
    message: 'Lisensi Cloud SaaS Aktif',
  });
});

// GET /api/settings/logs
router.get('/logs', verifyToken, async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS activity_log (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID,
          user_name VARCHAR(120),
          action VARCHAR(60) NOT NULL,
          detail TEXT,
          timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      const r = await client.query(
        'SELECT id, user_id AS "userId", user_name AS "userName", action, detail, timestamp FROM activity_log ORDER BY timestamp DESC LIMIT 100'
      );
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

// GET /api/settings
router.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query('SELECT key, value FROM settings ORDER BY key ASC');
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

// POST /api/settings
router.post('/', verifyToken, async (req, res, next) => {
  try {
    const payload = req.body;
    let entries = [];

    if (Array.isArray(payload)) {
      entries = payload.filter((item) => item && item.key).map((item) => [String(item.key), String(item.value ?? '')]);
    } else if (payload && typeof payload === 'object') {
      if (payload.key !== undefined) {
        entries = [[String(payload.key), String(payload.value ?? '')]];
      } else {
        const parsed = z.record(z.any()).parse(payload);
        entries = Object.entries(parsed).map(([k, v]) => [k, v === null || v === undefined ? '' : String(v)]);
      }
    }

    await withTenant(req.tenantSchema, async (client) => {
      for (const [key, value] of entries) {
        await client.query(
          `INSERT INTO settings (key, value, updated_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
          [key, value]
        );
      }
    });

    return res.json({ success: true, updated: entries.length });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
