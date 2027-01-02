'use strict';

const express = require('express');
const bcrypt = require('bcryptjs');
const { z } = require('zod');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken, requireRole } = require('../middleware/auth');

const ALLOWED_ROLES = ['owner', 'admin', 'kasir', 'desainer', 'operator'];

const createUserSchema = z.object({
  username: z.string().min(3, 'Username minimal 3 karakter').max(60),
  email: z.string().email('Email tidak valid').optional().nullable().or(z.literal('')),
  name: z.string().min(2, 'Nama lengkap wajib diisi').max(120),
  password: z.string().min(6, 'Password minimal 6 karakter').max(120),
  role: z.enum(ALLOWED_ROLES).default('kasir'),
});

const updateUserSchema = z.object({
  name: z.string().min(2).max(120).optional(),
  email: z.string().email().optional().nullable().or(z.literal('')),
  role: z.enum(ALLOWED_ROLES).optional(),
  isActive: z.boolean().optional(),
  password: z.string().min(6).max(120).optional(),
});

// GET /api/users - List staff inside current tenant shop
router.get('/', verifyToken, requireRole(['owner', 'admin']), async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `SELECT id, username, email, name, role, is_active AS "isActive", created_at AS "createdAt"
         FROM users
         ORDER BY created_at ASC`
      );
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

// POST /api/users - Add staff member with RBAC role
router.post('/', verifyToken, requireRole(['owner', 'admin']), async (req, res, next) => {
  try {
    const body = createUserSchema.parse(req.body);
    const passwordHash = await bcrypt.hash(body.password, 10);
    const username = body.username.trim().toLowerCase();
    const email = body.email && body.email.trim() ? body.email.trim().toLowerCase() : null;

    const created = await withTenant(req.tenantSchema, async (client) => {
      const existing = await client.query(
        'SELECT id FROM users WHERE LOWER(username) = $1',
        [username]
      );
      if (existing.rowCount > 0) {
        const err = new Error(`Username "${username}" sudah digunakan di toko ini.`);
        err.status = 409;
        throw err;
      }

      const r = await client.query(
        `INSERT INTO users (username, email, name, password_hash, role, is_active)
         VALUES ($1, $2, $3, $4, $5, TRUE)
         RETURNING id, username, email, name, role, is_active AS "isActive", created_at AS "createdAt"`,
        [username, email, body.name.trim(), passwordHash, body.role]
      );
      return r.rows[0];
    });

    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/users/:id - Update role, active state, name, or password
router.patch('/:id', verifyToken, requireRole(['owner', 'admin']), async (req, res, next) => {
  try {
    const body = updateUserSchema.parse(req.body);
    const passwordHash = body.password ? await bcrypt.hash(body.password, 10) : null;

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
          body.name ? body.name.trim() : null,
          body.email === '' ? null : (body.email ? body.email.trim().toLowerCase() : null),
          body.role ?? null,
          body.isActive ?? null,
          passwordHash,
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
router.delete('/:id', verifyToken, requireRole(['owner', 'admin']), async (req, res, next) => {
  try {
    if (req.params.id === req.user.userId) {
      return res.status(400).json({ message: 'Tidak dapat menghapus akun sendiri yang sedang aktif.' });
    }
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
