const express = require('express');
const router = express.Router();
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createEmployeeSchema, updateEmployeeSchema } = require('../validations/employeeSchema');
const { v4: uuidv4 } = require('uuid');

// GET all employees
router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT e.*, u.username as system_username, u.role as system_role
            FROM employees e
            LEFT JOIN users u ON e.user_id = u.id
            ORDER BY e.name ASC
        `);
        res.json(rows.map(r => ({
            ...r,
            isActive: Boolean(r.is_active)
        })));
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal mengambil data karyawan' });
    }
});

// POST new employee
router.post('/', verifyToken, requireRole(['admin']), validate(createEmployeeSchema), async (req, res) => {
    try {
        const { user_id, name, nik, phone, address, position, salary_type, base_salary, hourly_rate, isActive, is_active } = req.body;
        const id = uuidv4();
        const activeVal = isActive !== undefined
            ? (isActive ? 1 : 0)
            : (is_active !== undefined ? (Number(is_active) ? 1 : 0) : 1);

        await req.db.query(`
            INSERT INTO employees (id, user_id, name, nik, phone, address, position, salary_type, base_salary, hourly_rate, is_active)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [id, user_id || null, name, nik || null, phone || null, address || null, position || null, salary_type || 'monthly', Number(base_salary) || 0, Number(hourly_rate) || 0, activeVal]);

        res.status(201).json({ id, name, message: 'Karyawan berhasil ditambahkan' });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal menambah karyawan' });
    }
});

// PUT update employee
router.put('/:id', verifyToken, requireRole(['admin']), validate(updateEmployeeSchema), async (req, res) => {
    try {
        const { id } = req.params;
        const [existingRows] = await req.db.query('SELECT * FROM employees WHERE id = ?', [id]);
        if (existingRows.length === 0) {
            return res.status(404).json({ message: 'Karyawan tidak ditemukan' });
        }
        const existing = existingRows[0];
        const { user_id, name, nik, phone, address, position, salary_type, base_salary, hourly_rate, isActive, is_active } = req.body;

        let activeVal = existing.is_active;
        if (isActive !== undefined) {
            activeVal = isActive ? 1 : 0;
        } else if (is_active !== undefined) {
            activeVal = Number(is_active) ? 1 : 0;
        }

        await req.db.query(`
            UPDATE employees
            SET user_id=?, name=?, nik=?, phone=?, address=?, position=?, salary_type=?, base_salary=?, hourly_rate=?, is_active=?
            WHERE id=?
        `, [
            user_id !== undefined ? (user_id || null) : existing.user_id,
            name !== undefined ? name : existing.name,
            nik !== undefined ? (nik || null) : existing.nik,
            phone !== undefined ? (phone || null) : existing.phone,
            address !== undefined ? (address || null) : existing.address,
            position !== undefined ? (position || null) : existing.position,
            salary_type !== undefined ? salary_type : existing.salary_type,
            base_salary !== undefined ? Number(base_salary) : Number(existing.base_salary || 0),
            hourly_rate !== undefined ? Number(hourly_rate) : Number(existing.hourly_rate || 0),
            activeVal,
            id
        ]);

        res.json({ message: 'Data karyawan berhasil diperbarui' });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal memperbarui karyawan' });
    }
});

// DELETE employee
router.delete('/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;
        const [result] = await req.db.query('DELETE FROM employees WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Karyawan tidak ditemukan' });
        }
        res.json({ message: 'Karyawan berhasil dihapus' });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal menghapus karyawan' });
    }
});

module.exports = router;
