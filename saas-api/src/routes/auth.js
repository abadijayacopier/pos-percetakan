'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const router = express.Router();
const { withMaster, withTenant } = require('../config/db');
const {
  sanitizeShopCode,
  buildSchemaName,
  generateShopCode,
  ensureMasterSchema,
  provisionTenantSchema,
} = require('../db/schemaManager');
const { signTenantToken, verifyToken } = require('../middleware/auth');

const registerShopSchema = z.object({
  shopName: z.string().min(2, 'Nama toko minimal 2 karakter').max(150),
  shopCode: z.string().min(3).max(40).optional(),
  ownerName: z.string().min(2, 'Nama pemilik wajib diisi').max(120),
  email: z.string().email('Email tidak valid'),
  phone: z.string().max(40).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  username: z.string().min(3, 'Username minimal 3 karakter').max(60),
  password: z.string().min(6, 'Password minimal 6 karakter').max(120),
});

const loginSchema = z.object({
  shopCode: z.string().min(1).optional(),
  shopId: z.string().min(1).optional(),
  username: z.string().min(1, 'Username/email wajib diisi'),
  password: z.string().min(1, 'Password wajib diisi'),
}).refine((val) => Boolean((val.shopCode || val.shopId || '').trim()), {
  message: 'Kode toko (Shop ID) wajib diisi',
  path: ['shopCode'],
});

// POST /api/auth/register-shop - Self-service SaaS shop onboarding
router.post('/register-shop', async (req, res, next) => {
  try {
    const body = registerShopSchema.parse(req.body);
    const shopCode = body.shopCode
      ? sanitizeShopCode(body.shopCode)
      : sanitizeShopCode(generateShopCode(body.shopName));
    const schemaName = buildSchemaName(shopCode);
    const passwordHash = await bcrypt.hash(body.password, 10);

    const expiryDate = new Date();
    expiryDate.setDate(expiryDate.getDate() + 14); // 14-day free trial

    const result = await withMaster(async (client) => {
      await ensureMasterSchema(client);
      await client.query('BEGIN');
      try {
        const existing = await client.query(
          'SELECT id FROM public.shops WHERE LOWER(shop_code) = LOWER($1) OR schema_name = $2',
          [shopCode, schemaName]
        );
        if (existing.rowCount > 0) {
          const err = new Error(`Kode toko "${shopCode}" sudah dipakai. Silakan pilih kode lain.`);
          err.status = 409;
          throw err;
        }

        const shopInsert = await client.query(
          `INSERT INTO public.shops
           (shop_code, name, owner_name, owner_email, phone, address, schema_name, subscription_plan, subscription_status, expiry_date)
           VALUES ($1, $2, $3, $4, $5, $6, $7, 'trial', 'active', $8)
           RETURNING id, shop_code, name, owner_name, owner_email, schema_name, subscription_plan, subscription_status, expiry_date`,
          [
            shopCode,
            body.shopName.trim(),
            body.ownerName.trim(),
            body.email.trim().toLowerCase(),
            body.phone || null,
            body.address || null,
            schemaName,
            expiryDate.toISOString(),
          ]
        );
        const shop = shopInsert.rows[0];

        const ownerUser = await provisionTenantSchema(client, schemaName, {
          shopName: shop.name,
          ownerUser: {
            username: body.username.trim().toLowerCase(),
            email: body.email.trim().toLowerCase(),
            name: body.ownerName.trim(),
            passwordHash,
          },
        });

        await client.query('COMMIT');
        return { shop, ownerUser };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      }
    });

    const token = signTenantToken({
      userId: result.ownerUser.id,
      username: result.ownerUser.username,
      name: result.ownerUser.name,
      role: result.ownerUser.role,
      shopId: result.shop.id,
      shopCode: result.shop.shop_code,
      shopName: result.shop.name,
      schemaName: result.shop.schema_name,
    });

    return res.status(201).json({
      message: 'Toko baru berhasil dibuat dengan database (schema) terpisah!',
      token,
      user: result.ownerUser,
      shop: {
        id: result.shop.id,
        shopCode: result.shop.shop_code,
        name: result.shop.name,
        schemaName: result.shop.schema_name,
        subscriptionPlan: result.shop.subscription_plan,
        subscriptionStatus: result.shop.subscription_status,
        expiryDate: result.shop.expiry_date,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// POST /api/auth/login - Login scoped to shopCode/shopId -> isolated schema
router.post('/login', async (req, res, next) => {
  try {
    const body = loginSchema.parse(req.body);
    const rawShop = body.shopCode || body.shopId;
    const shopCode = sanitizeShopCode(rawShop);

    const shop = await withMaster(async (client) => {
      const r = await client.query(
        `SELECT id, shop_code, name, schema_name, subscription_plan, subscription_status, expiry_date
         FROM public.shops
         WHERE LOWER(shop_code) = LOWER($1)
         LIMIT 1`,
        [shopCode]
      );
      return r.rows[0] || null;
    });

    if (!shop) {
      return res.status(404).json({ message: `Toko dengan kode "${shopCode}" tidak ditemukan.` });
    }

    if (shop.subscription_status !== 'active') {
      return res.status(403).json({ message: 'Langganan toko sedang nonaktif. Hubungi admin.' });
    }

    const user = await withTenant(shop.schema_name, async (client) => {
      const loginKey = body.username.trim().toLowerCase();
      const r = await client.query(
        `SELECT id, username, email, name, password_hash, role, is_active
         FROM users
         WHERE LOWER(username) = $1 OR LOWER(email) = $1
         LIMIT 1`,
        [loginKey]
      );
      return r.rows[0] || null;
    });

    if (!user || !user.is_active) {
      return res.status(401).json({ message: 'Username atau password salah.' });
    }

    const validPassword = await bcrypt.compare(body.password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ message: 'Username atau password salah.' });
    }

    const token = signTenantToken({
      userId: user.id,
      username: user.username,
      name: user.name,
      role: user.role,
      shopId: shop.id,
      shopCode: shop.shop_code,
      shopName: shop.name,
      schemaName: shop.schema_name,
    });

    return res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        name: user.name,
        role: user.role,
      },
      shop: {
        id: shop.id,
        shopCode: shop.shop_code,
        name: shop.name,
        schemaName: shop.schema_name,
        subscriptionPlan: shop.subscription_plan,
        subscriptionStatus: shop.subscription_status,
        expiryDate: shop.expiry_date,
      },
    });
  } catch (err) {
    return next(err);
  }
});

// GET /api/auth/info - Runtime mode discovery for POS client & Capacitor APK
router.get('/info', (_req, res) => {
  return res.json({
    mode: 'saas',
    isSaaS: true,
    isolation: 'schema-per-tenant',
  });
});

// GET /api/auth/me
router.get('/me', verifyToken, async (req, res, next) => {
  try {
    return res.json({
      user: {
        id: req.user.userId,
        username: req.user.username,
        name: req.user.name,
        role: req.user.role,
      },
      shop: {
        id: req.user.shopId,
        shopCode: req.user.shopCode,
        name: req.user.shopName,
        schemaName: req.tenantSchema,
      },
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
