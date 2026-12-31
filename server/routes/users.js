const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createUserSchema, updateUserSchema } = require('../validations/userSchema');
const { logActivity } = require('../utils/logger');

// GET all users (Admin only)
router.get('/', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const [rows] = await req.db.query('SELECT id, name, username, role, is_active FROM users');
        res.json(rows.map((r) => ({
            ...r,
            isActive: Boolean(r.is_active)
        })));
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal mengambil data pengguna' });
    }
});

// POST new user
router.post('/', verifyToken, requireRole(['admin']), validate(createUserSchema), async (req, res) => {
    try {
        const { name, username, password, role, isActive } = req.body;

        const [existing] = await req.db.query('SELECT id FROM users WHERE username = ?', [username]);
        if (existing.length > 0) {
            return res.status(409).json({ message: 'Username sudah terpakai' });
        }

        const id = uuidv4();
        const hashed = await bcrypt.hash(password, 10);
        const is_active = isActive ? 1 : 0;

        await req.db.query(
            'INSERT INTO users (id, name, username, password, role, is_active) VALUES (?, ?, ?, ?, ?, ?)',
            [id, name, username, hashed, role, is_active]
        );

        await logActivity(req.user.id, 'CREATE_USER', name, `Tambah user baru: ${username} (${role})`, req.ip, req.user.name);

        res.status(201).json({
            id,
            name,
            username,
            role,
            isActive: Boolean(is_active)
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal menambah pengguna' });
    }
});

// PUT update user
router.put('/:id', verifyToken, requireRole(['admin']), validate(updateUserSchema), async (req, res) => {
    try {
        const { id } = req.params;
        const { name, username, password, role, isActive } = req.body;

        const [targetRows] = await req.db.query('SELECT id, is_active FROM users WHERE id = ?', [id]);
        if (targetRows.length === 0) {
            return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
        }

        const [existing] = await req.db.query('SELECT id FROM users WHERE username = ? AND id != ?', [username, id]);
        if (existing.length > 0) {
            return res.status(409).json({ message: 'Username sudah dipakai' });
        }

        const is_active = isActive === undefined ? Number(targetRows[0].is_active) : (isActive ? 1 : 0);

        if (password && password.trim() !== '') {
            const hashed = await bcrypt.hash(password, 10);
            await req.db.query(
                'UPDATE users SET name=?, username=?, password=?, role=?, is_active=? WHERE id=?',
                [name, username, hashed, role, is_active, id]
            );
        } else {
            await req.db.query(
                'UPDATE users SET name=?, username=?, role=?, is_active=? WHERE id=?',
                [name, username, role, is_active, id]
            );
        }

        await logActivity(req.user.id, 'UPDATE_USER', name, `Update data user: ${username}`, req.ip, req.user.name);

        res.json({
            id,
            name,
            username,
            role,
            isActive: Boolean(is_active),
            message: 'Pengguna berhasil diperbarui'
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal memperbarui pengguna' });
    }
});

// DELETE user
router.delete('/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;
        const [userArr] = await req.db.query('SELECT name, username FROM users WHERE id = ?', [id]);
        if (userArr.length === 0) {
            return res.status(404).json({ message: 'Pengguna tidak ditemukan' });
        }

        const userName = userArr[0].name;
        await req.db.query('DELETE FROM users WHERE id = ?', [id]);

        await logActivity(req.user.id, 'DELETE_USER', userName, `Hapus user ID: ${id}`, req.ip, req.user.name);

        res.json({ message: 'Pengguna berhasil dihapus' });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal menghapus pengguna' });
    }
});

module.exports = router;
