'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken, requireRole } = require('../middleware/auth');

const createUserSchema = z.object({
  username: z.string().min(2).max(60),
  name: z.string().min(1).max(120),
  email: z.string().email().optional().nullable(),
  password: z.string().min(3).max(120),
  role: z.string().min(1).max(30).default('kasir'),
  isActive: z.boolean().optional(),
});

// GET /api/users
router.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        'SELECT id, username, email, name, role, is_active AS "isActive", created_at AS "createdAt" FROM users ORDER BY created_at DESC'
      );
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

// POST /api/users
router.post('/', verifyToken, requireRole(['admin', 'pemilik', 'owner']), async (req, res, next) => {
  try {
    const body = createUserSchema.parse(req.body);
    const hash = await bcrypt.hash(body.password, 10);
    const created = await withTenant(req.tenantSchema, async (client) => {
      const existing = await client.query('SELECT id FROM users WHERE LOWER(username) = LOWER($1)', [body.username.trim()]);
      if (existing.rowCount > 0) {
        const err = new Error('Username sudah terdaftar.');
        err.status = 409;
        throw err;
      }
      const r = await client.query(
        `INSERT INTO users (username, email, name, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, username, email, name, role, is_active AS "isActive", created_at AS "createdAt"`,
        [
          body.username.trim().toLowerCase(),
          body.email ? body.email.trim().toLowerCase() : null,
          body.name.trim(),
          hash,
          body.role.trim().toLowerCase(),
          body.isActive ?? true,
        ]
      );
      return r.rows[0];
    });
    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

// PUT /api/users/:id
router.put('/:id', verifyToken, requireRole(['admin', 'pemilik', 'owner']), async (req, res, next) => {
  try {
    const { name, email, role, password, isActive } = req.body || {};
    const hash = password && String(password).trim() ? await bcrypt.hash(String(password), 10) : null;

    const updated = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `UPDATE users
         SET name = COALESCE($1, name),
             email = COALESCE($2, email),
             role = COALESCE($3, role),
             is_active = COALESCE($4, is_active),
             password_hash = COALESCE($5, password_hash)
         WHERE id = $6
         RETURNING id, username, email, name, role, is_active AS "isActive", created_at AS "createdAt"`,
        [
          name !== undefined ? String(name).trim() : null,
          email !== undefined ? String(email).trim().toLowerCase() : null,
          role !== undefined ? String(role).trim().toLowerCase() : null,
          isActive !== undefined ? Boolean(isActive) : null,
          hash,
          req.params.id,
        ]
      );
      return r.rows[0] || null;
    });

    if (!updated) return res.status(404).json({ message: 'Pengguna tidak ditemukan.' });
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/users/:id
router.delete('/:id', verifyToken, requireRole(['admin', 'pemilik', 'owner']), async (req, res, next) => {
  try {
    const deleted = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query('DELETE FROM users WHERE id = $1 RETURNING id', [req.params.id]);
      return r.rowCount > 0;
    });
    if (!deleted) return res.status(404).json({ message: 'Pengguna tidak ditemukan.' });
    return res.json({ message: 'Pengguna berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
