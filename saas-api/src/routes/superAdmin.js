'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const router = express.Router();
const { withMaster } = require('../config/db');
const { verifyPlatformAdmin, signPlatformAdminToken } = require('../middleware/auth');

const adminLoginSchema = z.object({
  email: z.string().min(1).optional(),
  username: z.string().min(1).optional(),
  password: z.string().min(1),
}).refine((val) => Boolean((val.email || val.username || '').trim()), {
  message: 'Email atau username super admin wajib diisi.',
  path: ['email'],
});

router.post('/login', async (req, res, next) => {
  try {
    const body = adminLoginSchema.parse(req.body);
    const loginId = (body.email || body.username || '').trim();
    const admin = await withMaster(async (client) => {
      const r = await client.query(
        'SELECT id, email, name, password_hash FROM public.super_admins WHERE LOWER(email) = LOWER($1) OR LOWER(name) = LOWER($1) LIMIT 1',
        [loginId]
      );
      return r.rows[0] || null;
    });

    if (!admin || !(await bcrypt.compare(body.password, admin.password_hash))) {
      return res.status(401).json({ message: 'Email atau password super admin salah.' });
    }

    return res.json({
      token: signPlatformAdminToken(admin),
      admin: { id: admin.id, email: admin.email, name: admin.name },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/shops', verifyPlatformAdmin, async (req, res, next) => {
  try {
    const rows = await withMaster(async (client) => {
      const r = await client.query(
        `SELECT id, shop_code AS "shopCode", name, owner_name AS "ownerName",
                owner_email AS "ownerEmail", phone, schema_name AS "schemaName",
                subscription_plan AS "subscriptionPlan",
                subscription_status AS "subscriptionStatus",
                expiry_date AS "expiryDate", created_at AS "createdAt"
         FROM public.shops
         ORDER BY created_at DESC`
      );
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

router.patch('/shops/:id/status', verifyPlatformAdmin, async (req, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['active', 'expired', 'suspended']),
      plan: z.string().max(30).optional(),
    });
    const body = schema.parse(req.body);

    const updated = await withMaster(async (client) => {
      const r = await client.query(
        `UPDATE public.shops
         SET subscription_status = $1,
             subscription_plan = COALESCE($2, subscription_plan),
             updated_at = NOW()
         WHERE id = $3
         RETURNING id, shop_code AS "shopCode", subscription_status AS "subscriptionStatus",
                   subscription_plan AS "subscriptionPlan"`,
        [body.status, body.plan ?? null, req.params.id]
      );
      return r.rows[0] || null;
    });

    if (!updated) return res.status(404).json({ message: 'Toko tidak ditemukan.' });
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
