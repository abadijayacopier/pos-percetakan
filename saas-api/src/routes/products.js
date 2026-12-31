'use strict';

const express = require('express');
const { z } = require('zod');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken } = require('../middleware/auth');

const productSchema = z.object({
  code: z.string().min(1).max(60).optional(),
  name: z.string().min(1, 'Nama produk wajib diisi').max(150),
  categoryId: z.string().max(64).optional().nullable(),
  buyPrice: z.coerce.number().min(0).default(0),
  sellPrice: z.coerce.number().min(0),
  stock: z.coerce.number().min(0).default(0),
  minStock: z.coerce.number().min(0).default(5),
  unit: z.string().min(1).max(30).default('pcs'),
  emoji: z.string().max(16).default('📄'),
  imageUrl: z.string().url().optional().nullable(),
  isService: z.boolean().default(false),
});

router.get('/categories', verifyToken, async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query('SELECT id, name, emoji FROM categories ORDER BY name ASC');
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/categories', verifyToken, async (req, res, next) => {
  try {
    const name = String(req.body?.name || '').trim();
    const emoji = String(req.body?.emoji || '📦').trim();
    if (!name) return res.status(400).json({ message: 'Nama kategori wajib diisi.' });
    const id = `cat-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40)}-${Date.now().toString(36)}`;
    const created = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        'INSERT INTO categories (id, name, emoji) VALUES ($1, $2, $3) RETURNING id, name, emoji',
        [id, name, emoji]
      );
      return r.rows[0];
    });
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

router.delete('/categories/:id', verifyToken, async (req, res, next) => {
  try {
    const deleted = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query('DELETE FROM categories WHERE id = $1 RETURNING id', [req.params.id]);
      return r.rowCount > 0;
    });
    if (!deleted) return res.status(404).json({ message: 'Kategori tidak ditemukan.' });
    return res.json({ message: 'Kategori berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
});

router.get('/public', async (_req, res) => {
  return res.json([]);
});

router.get('/stock-history', verifyToken, async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS stock_movements (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          item_type VARCHAR(20) NOT NULL DEFAULT 'product',
          item_id UUID,
          item_name VARCHAR(150),
          qty_change NUMERIC(14, 2) NOT NULL DEFAULT 0,
          type VARCHAR(30) NOT NULL DEFAULT 'adjustment',
          note TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      const r = await client.query(
        'SELECT id, item_type AS "itemType", item_id AS "itemId", item_name AS "itemName", qty_change AS "qtyChange", type, note, created_at AS "createdAt" FROM stock_movements ORDER BY created_at DESC LIMIT 200'
      );
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

router.get('/damaged', verifyToken, async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS damaged_goods (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          product_id UUID,
          product_name VARCHAR(150) NOT NULL,
          qty NUMERIC(14, 2) NOT NULL DEFAULT 1,
          reason TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      const r = await client.query(
        'SELECT id, product_id AS "productId", product_name AS "productName", qty, reason, created_at AS "createdAt" FROM damaged_goods ORDER BY created_at DESC'
      );
      return r.rows.map((row) => ({ ...row, qty: Number(row.qty) }));
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/damaged', verifyToken, async (req, res, next) => {
  try {
    const { productId, productName, qty, reason } = req.body || {};
    const numQty = Number(qty || 0);
    if (numQty <= 0) return res.status(400).json({ message: 'Jumlah barang rusak harus lebih dari 0.' });
    const created = await withTenant(req.tenantSchema, async (client) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS damaged_goods (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          product_id UUID,
          product_name VARCHAR(150) NOT NULL,
          qty NUMERIC(14, 2) NOT NULL DEFAULT 1,
          reason TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      let resolvedName = productName || 'Produk';
      if (productId) {
        const p = await client.query('SELECT name FROM products WHERE id = $1', [productId]);
        if (p.rows[0]) resolvedName = p.rows[0].name;
        await client.query('UPDATE products SET stock = GREATEST(0, stock - $1), updated_at = NOW() WHERE id = $2', [numQty, productId]);
      }
      const r = await client.query(
        'INSERT INTO damaged_goods (product_id, product_name, qty, reason) VALUES ($1, $2, $3, $4) RETURNING id, product_id AS "productId", product_name AS "productName", qty, reason, created_at AS "createdAt"',
        [productId || null, resolvedName, numQty, reason || null]
      );
      return r.rows[0];
    });
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

router.get('/', verifyToken, async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const categoryId = String(req.query.categoryId || '').trim();

    const rows = await withTenant(req.tenantSchema, async (client) => {
      const params = [];
      let sql = `
        SELECT p.id, p.code, p.name, p.category_id AS "categoryId",
               p.buy_price AS "buyPrice", p.sell_price AS "sellPrice",
               p.stock, p.min_stock AS "minStock", p.unit, p.emoji,
               p.image_url AS "imageUrl", p.is_service AS "isService",
               c.name AS "categoryName"
        FROM products p
        LEFT JOIN categories c ON c.id = p.category_id
        WHERE 1=1
      `;

      if (search) {
        params.push(`%${search.toLowerCase()}%`);
        sql += ` AND (LOWER(p.name) LIKE $${params.length} OR LOWER(p.code) LIKE $${params.length})`;
      }
      if (categoryId && categoryId !== 'all') {
        params.push(categoryId);
        sql += ` AND p.category_id = $${params.length}`;
      }
      sql += ' ORDER BY p.name ASC';

      const r = await client.query(sql, params);
      return r.rows.map((item) => ({
        ...item,
        buyPrice: Number(item.buyPrice),
        sellPrice: Number(item.sellPrice),
        stock: Number(item.stock),
        minStock: Number(item.minStock),
      }));
    });

    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/', verifyToken, async (req, res, next) => {
  try {
    const body = productSchema.parse(req.body);
    const code = body.code || `PRD-${Date.now().toString(36).toUpperCase()}`;

    const created = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `INSERT INTO products (code, name, category_id, buy_price, sell_price, stock, min_stock, unit, emoji, image_url, is_service)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         RETURNING id, code, name, category_id AS "categoryId", buy_price AS "buyPrice",
                   sell_price AS "sellPrice", stock, min_stock AS "minStock", unit, emoji,
                   image_url AS "imageUrl", is_service AS "isService"`,
        [
          code,
          body.name,
          body.categoryId || null,
          body.buyPrice,
          body.sellPrice,
          body.stock,
          body.minStock,
          body.unit,
          body.emoji,
          body.imageUrl || null,
          body.isService,
        ]
      );
      return r.rows[0];
    });

    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

router.put('/:id', verifyToken, async (req, res, next) => {
  try {
    const body = productSchema.partial().parse(req.body);
    const updated = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `UPDATE products
         SET name = COALESCE($1, name),
             category_id = COALESCE($2, category_id),
             buy_price = COALESCE($3, buy_price),
             sell_price = COALESCE($4, sell_price),
             stock = COALESCE($5, stock),
             min_stock = COALESCE($6, min_stock),
             unit = COALESCE($7, unit),
             emoji = COALESCE($8, emoji),
             image_url = COALESCE($9, image_url),
             is_service = COALESCE($10, is_service),
             updated_at = NOW()
         WHERE id = $11
         RETURNING id, code, name, category_id AS "categoryId", buy_price AS "buyPrice",
                   sell_price AS "sellPrice", stock, min_stock AS "minStock", unit, emoji,
                   image_url AS "imageUrl", is_service AS "isService"`,
        [
          body.name ?? null,
          body.categoryId ?? null,
          body.buyPrice ?? null,
          body.sellPrice ?? null,
          body.stock ?? null,
          body.minStock ?? null,
          body.unit ?? null,
          body.emoji ?? null,
          body.imageUrl ?? null,
          body.isService ?? null,
          req.params.id,
        ]
      );
      return r.rows[0] || null;
    });

    if (!updated) return res.status(404).json({ message: 'Produk tidak ditemukan.' });
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', verifyToken, async (req, res, next) => {
  try {
    const deleted = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query('DELETE FROM products WHERE id = $1 RETURNING id', [req.params.id]);
      return r.rowCount > 0;
    });
    if (!deleted) return res.status(404).json({ message: 'Produk tidak ditemukan.' });
    return res.json({ message: 'Produk berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
