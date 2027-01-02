'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const router = express.Router();
const { withMaster } = require('../config/db');
const {
  ensureMasterSchema,
  sanitizeShopCode,
  buildSchemaName,
  generateShopCode,
  provisionTenantSchema,
} = require('../db/schemaManager');
const { verifyPlatformAdmin, signPlatformAdminToken } = require('../middleware/auth');
const { loadPlatformConfig } = require('./platform');

const adminLoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const bootstrapSchema = z.object({
  name: z.string().min(2).max(120).default('Pemilik Platform'),
  email: z.string().email('Email tidak valid'),
  password: z.string().min(8, 'Password minimal 8 karakter').max(120),
});

const createShopAdminSchema = z.object({
  shopName: z.string().min(2).max(150),
  shopCode: z.string().min(3).max(40).optional(),
  ownerName: z.string().min(2).max(120),
  email: z.string().email(),
  phone: z.string().max(40).optional().nullable(),
  username: z.string().min(3).max(60),
  password: z.string().min(6).max(120),
  plan: z.enum(['trial', 'basic', 'pro', 'enterprise']).default('trial'),
  durationMonths: z.coerce.number().int().min(1).max(36).default(1),
});

const updateSettingsSchema = z.object({
  platformName: z.string().min(2).max(100).optional(),
  deploymentMode: z.enum(['cloud_saas', 'vps']).optional(),
  apiBaseUrl: z.string().url().optional().or(z.literal('')),
  vpsBaseUrl: z.string().url().optional().or(z.literal('')),
  showServerConfigOnLogin: z.boolean().optional(),
  defaultTrialDays: z.coerce.number().int().min(1).max(365).optional(),
  maintenanceMode: z.boolean().optional(),
  announcementBanner: z.string().max(300).optional(),
});

// GET /api/super-admin/needs-setup - Check if first platform owner needs to be created
router.get('/needs-setup', async (_req, res, next) => {
  try {
    const count = await withMaster(async (client) => {
      await ensureMasterSchema(client);
      const r = await client.query('SELECT COUNT(*)::int AS count FROM public.super_admins');
      return r.rows[0].count;
    });
    return res.json({ needsSetup: count === 0 });
  } catch (err) {
    return next(err);
  }
});

// POST /api/super-admin/bootstrap - Create very first Super Admin (locked once >= 1 exists)
router.post('/bootstrap', async (req, res, next) => {
  try {
    const body = bootstrapSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(body.password, 10);

    const admin = await withMaster(async (client) => {
      await ensureMasterSchema(client);
      const check = await client.query('SELECT COUNT(*)::int AS count FROM public.super_admins');
      if (check.rows[0].count > 0) {
        const err = new Error('Super Admin sudah pernah dibuat. Silakan login.');
        err.status = 409;
        throw err;
      }

      const r = await client.query(
        `INSERT INTO public.super_admins (email, name, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, email, name`,
        [body.email.trim().toLowerCase(), body.name.trim(), passwordHash]
      );
      return r.rows[0];
    });

    return res.status(201).json({
      token: signPlatformAdminToken(admin),
      admin,
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const body = adminLoginSchema.parse(req.body);
    const admin = await withMaster(async (client) => {
      await ensureMasterSchema(client);
      const r = await client.query(
        'SELECT id, email, name, password_hash FROM public.super_admins WHERE LOWER(email) = LOWER($1) LIMIT 1',
        [body.email]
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

// GET /api/super-admin/stats
router.get('/stats', verifyPlatformAdmin, async (_req, res, next) => {
  try {
    const stats = await withMaster(async (client) => {
      await ensureMasterSchema(client);
      const shopsRes = await client.query(`
        SELECT
          COUNT(*)::int AS total_shops,
          COUNT(*) FILTER (WHERE subscription_status = 'active')::int AS active_shops,
          COUNT(*) FILTER (WHERE subscription_status = 'suspended')::int AS suspended_shops,
          COUNT(*) FILTER (WHERE subscription_status = 'expired')::int AS expired_shops
        FROM public.shops
      `);
      const payRes = await client.query(`
        SELECT
          COALESCE(SUM(amount) FILTER (WHERE status = 'paid'), 0)::numeric AS total_revenue,
          COUNT(*) FILTER (WHERE status = 'pending')::int AS pending_payments
        FROM public.subscription_payments
      `);
      return {
        totalShops: shopsRes.rows[0].total_shops,
        activeShops: shopsRes.rows[0].active_shops,
        suspendedShops: shopsRes.rows[0].suspended_shops,
        expiredShops: shopsRes.rows[0].expired_shops,
        totalRevenue: Number(payRes.rows[0].total_revenue || 0),
        pendingPayments: payRes.rows[0].pending_payments,
      };
    });
    return res.json(stats);
  } catch (err) {
    return next(err);
  }
});

// GET /api/super-admin/shops
router.get('/shops', verifyPlatformAdmin, async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const status = String(req.query.status || '').trim();

    const rows = await withMaster(async (client) => {
      await ensureMasterSchema(client);
      const params = [];
      let sql = `
        SELECT id, shop_code AS "shopCode", name, owner_name AS "ownerName",
               owner_email AS "ownerEmail", phone, schema_name AS "schemaName",
               subscription_plan AS "subscriptionPlan",
               subscription_status AS "subscriptionStatus",
               expiry_date AS "expiryDate", created_at AS "createdAt"
        FROM public.shops
        WHERE 1=1
      `;
      if (status && status !== 'all') {
        params.push(status);
        sql += ` AND subscription_status = $${params.length}`;
      }
      if (search) {
        params.push(`%${search.toLowerCase()}%`);
        sql += ` AND (LOWER(name) LIKE $${params.length} OR LOWER(shop_code) LIKE $${params.length} OR LOWER(owner_email) LIKE $${params.length})`;
      }
      sql += ' ORDER BY created_at DESC';
      const r = await client.query(sql, params);
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

// POST /api/super-admin/shops - Create new tenant shop directly from platform admin
router.post('/shops', verifyPlatformAdmin, async (req, res, next) => {
  try {
    const body = createShopAdminSchema.parse(req.body);
    const shopCode = body.shopCode
      ? sanitizeShopCode(body.shopCode)
      : sanitizeShopCode(generateShopCode(body.shopName));
    const schemaName = buildSchemaName(shopCode);
    const passwordHash = await bcrypt.hash(body.password, 10);

    const expiryDate = new Date();
    expiryDate.setMonth(expiryDate.getMonth() + body.durationMonths);

    const created = await withMaster(async (client) => {
      await ensureMasterSchema(client);
      await client.query('BEGIN');
      try {
        const exists = await client.query(
          'SELECT id FROM public.shops WHERE LOWER(shop_code) = LOWER($1) OR schema_name = $2',
          [shopCode, schemaName]
        );
        if (exists.rowCount > 0) {
          const err = new Error(`Kode toko "${shopCode}" sudah terdaftar.`);
          err.status = 409;
          throw err;
        }

        const shopInsert = await client.query(
          `INSERT INTO public.shops
           (shop_code, name, owner_name, owner_email, phone, schema_name, subscription_plan, subscription_status, expiry_date)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'active', $8)
           RETURNING id, shop_code AS "shopCode", name, owner_name AS "ownerName",
                     owner_email AS "ownerEmail", schema_name AS "schemaName",
                     subscription_plan AS "subscriptionPlan",
                     subscription_status AS "subscriptionStatus",
                     expiry_date AS "expiryDate"`,
          [
            shopCode,
            body.shopName.trim(),
            body.ownerName.trim(),
            body.email.trim().toLowerCase(),
            body.phone || null,
            schemaName,
            body.plan,
            expiryDate.toISOString(),
          ]
        );

        await provisionTenantSchema(client, schemaName, {
          shopName: body.shopName.trim(),
          ownerUser: {
            username: body.username.trim().toLowerCase(),
            email: body.email.trim().toLowerCase(),
            name: body.ownerName.trim(),
            passwordHash,
          },
        });

        await client.query('COMMIT');
        return shopInsert.rows[0];
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    });

    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/super-admin/shops/:id/status
router.patch('/shops/:id/status', verifyPlatformAdmin, async (req, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['active', 'expired', 'suspended']),
      plan: z.string().max(30).optional(),
      extendMonths: z.coerce.number().int().min(1).max(36).optional(),
    });
    const body = schema.parse(req.body);

    const updated = await withMaster(async (client) => {
      let newExpiry = null;
      if (body.extendMonths) {
        const cur = await client.query('SELECT expiry_date FROM public.shops WHERE id = $1', [req.params.id]);
        if (cur.rowCount === 0) return null;
        const base =
          cur.rows[0].expiry_date && new Date(cur.rows[0].expiry_date) > new Date()
            ? new Date(cur.rows[0].expiry_date)
            : new Date();
        base.setMonth(base.getMonth() + body.extendMonths);
        newExpiry = base.toISOString();
      }

      const r = await client.query(
        `UPDATE public.shops
         SET subscription_status = $1,
             subscription_plan = COALESCE($2, subscription_plan),
             expiry_date = COALESCE($3, expiry_date),
             updated_at = NOW()
         WHERE id = $4
         RETURNING id, shop_code AS "shopCode", subscription_status AS "subscriptionStatus",
                   subscription_plan AS "subscriptionPlan", expiry_date AS "expiryDate"`,
        [body.status, body.plan ?? null, newExpiry, req.params.id]
      );
      return r.rows[0] || null;
    });

    if (!updated) return res.status(404).json({ message: 'Toko tidak ditemukan.' });
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

// GET /api/super-admin/payments
router.get('/payments', verifyPlatformAdmin, async (_req, res, next) => {
  try {
    const rows = await withMaster(async (client) => {
      await ensureMasterSchema(client);
      const r = await client.query(`
        SELECT p.id, p.shop_id AS "shopId", s.name AS "shopName", s.shop_code AS "shopCode",
               p.plan, p.amount, p.duration_months AS "durationMonths", p.status,
               p.reference, p.notes, p.paid_at AS "paidAt", p.created_at AS "createdAt"
        FROM public.subscription_payments p
        JOIN public.shops s ON s.id = p.shop_id
        ORDER BY p.created_at DESC
        LIMIT 100
      `);
      return r.rows.map((row) => ({ ...row, amount: Number(row.amount) }));
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

// POST /api/super-admin/payments - Record manual subscription payment & auto-extend shop
router.post('/payments', verifyPlatformAdmin, async (req, res, next) => {
  try {
    const schema = z.object({
      shopId: z.string().uuid(),
      plan: z.enum(['basic', 'pro', 'enterprise']).default('basic'),
      amount: z.coerce.number().min(0),
      durationMonths: z.coerce.number().int().min(1).max(36).default(1),
      reference: z.string().max(100).optional().nullable(),
      notes: z.string().max(300).optional().nullable(),
    });
    const body = schema.parse(req.body);

    const payment = await withMaster(async (client) => {
      await ensureMasterSchema(client);
      await client.query('BEGIN');
      try {
        const payRes = await client.query(
          `INSERT INTO public.subscription_payments
           (shop_id, plan, amount, duration_months, status, reference, notes, paid_at)
           VALUES ($1, $2, $3, $4, 'paid', $5, $6, NOW())
           RETURNING id, shop_id AS "shopId", plan, amount, duration_months AS "durationMonths",
                     status, reference, notes, paid_at AS "paidAt"`,
          [body.shopId, body.plan, body.amount, body.durationMonths, body.reference || null, body.notes || null]
        );

        const cur = await client.query('SELECT expiry_date FROM public.shops WHERE id = $1', [body.shopId]);
        const base =
          cur.rowCount > 0 && cur.rows[0].expiry_date && new Date(cur.rows[0].expiry_date) > new Date()
            ? new Date(cur.rows[0].expiry_date)
            : new Date();
        base.setMonth(base.getMonth() + body.durationMonths);

        await client.query(
          `UPDATE public.shops
           SET subscription_status = 'active',
               subscription_plan = $1,
               expiry_date = $2,
               updated_at = NOW()
           WHERE id = $3`,
          [body.plan, base.toISOString(), body.shopId]
        );

        await client.query('COMMIT');
        return { ...payRes.rows[0], amount: Number(payRes.rows[0].amount) };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    });

    return res.status(201).json(payment);
  } catch (err) {
    return next(err);
  }
});

// GET /api/super-admin/settings
router.get('/settings', verifyPlatformAdmin, async (_req, res, next) => {
  try {
    const config = await withMaster((client) => loadPlatformConfig(client));
    return res.json(config);
  } catch (err) {
    return next(err);
  }
});

// PUT /api/super-admin/settings - Update server mode (Cloud SaaS / VPS), login server visibility, banner
router.put('/settings', verifyPlatformAdmin, async (req, res, next) => {
  try {
    const body = updateSettingsSchema.parse(req.body);
    const pairs = {
      platform_name: body.platformName,
      deployment_mode: body.deploymentMode,
      api_base_url: body.apiBaseUrl,
      vps_base_url: body.vpsBaseUrl,
      show_server_config_on_login:
        body.showServerConfigOnLogin !== undefined ? String(body.showServerConfigOnLogin) : undefined,
      default_trial_days:
        body.defaultTrialDays !== undefined ? String(body.defaultTrialDays) : undefined,
      maintenance_mode:
        body.maintenanceMode !== undefined ? String(body.maintenanceMode) : undefined,
      announcement_banner: body.announcementBanner,
    };

    const config = await withMaster(async (client) => {
      await ensureMasterSchema(client);
      for (const [key, value] of Object.entries(pairs)) {
        if (value === undefined) continue;
        await client.query(
          `INSERT INTO public.platform_settings (key, value, updated_at)
           VALUES ($1, $2, NOW())
           ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
          [key, value]
        );
      }
      return loadPlatformConfig(client);
    });

    return res.json(config);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
