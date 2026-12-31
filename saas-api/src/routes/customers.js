'use strict';

const express = require('express');
const { z } = require('zod');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken } = require('../middleware/auth');

const customerSchema = z.object({
  name: z.string().min(1, 'Nama pelanggan wajib diisi').max(150),
  phone: z.string().max(40).optional().nullable(),
  company: z.string().max(150).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  notes: z.string().max(500).optional().nullable(),
});

router.get('/', verifyToken, async (req, res, next) => {
  try {
    const search = String(req.query.search || '').trim();
    const rows = await withTenant(req.tenantSchema, async (client) => {
      const params = [];
      let sql = 'SELECT id, name, phone, company, address, notes, created_at AS "createdAt" FROM customers WHERE 1=1';
      if (search) {
        params.push(`%${search.toLowerCase()}%`);
        sql += ` AND (LOWER(name) LIKE $1 OR LOWER(COALESCE(phone, '')) LIKE $1 OR LOWER(COALESCE(company, '')) LIKE $1)`;
      }
      sql += ' ORDER BY name ASC';
      const r = await client.query(sql, params);
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

router.post('/', verifyToken, async (req, res, next) => {
  try {
    const body = customerSchema.parse(req.body);
    const created = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `INSERT INTO customers (name, phone, company, address, notes)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, phone, company, address, notes, created_at AS "createdAt"`,
        [body.name, body.phone || null, body.company || null, body.address || null, body.notes || null]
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
    const body = customerSchema.partial().parse(req.body);
    const updated = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `UPDATE customers
         SET name = COALESCE($1, name),
             phone = COALESCE($2, phone),
             company = COALESCE($3, company),
             address = COALESCE($4, address),
             notes = COALESCE($5, notes)
         WHERE id = $6
         RETURNING id, name, phone, company, address, notes, created_at AS "createdAt"`,
        [body.name ?? null, body.phone ?? null, body.company ?? null, body.address ?? null, body.notes ?? null, req.params.id]
      );
      return r.rows[0] || null;
    });
    if (!updated) return res.status(404).json({ message: 'Pelanggan tidak ditemukan.' });
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', verifyToken, async (req, res, next) => {
  try {
    const deleted = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query('DELETE FROM customers WHERE id = $1 RETURNING id', [req.params.id]);
      return r.rowCount > 0;
    });
    if (!deleted) return res.status(404).json({ message: 'Pelanggan tidak ditemukan.' });
    return res.json({ message: 'Pelanggan berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
