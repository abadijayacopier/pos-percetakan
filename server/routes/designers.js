'use strict';
const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
    createDesignerSchema,
    updateDesignerSchema,
    assignDesignerSchema,
    finishDesignTaskSchema
} = require('../validations/designerSchema');

const INACTIVE_DP_TASK_STATUSES_SQL = "('batal', 'selesai', 'diambil', 'produksi', 'cetak', 'finishing')";
const INACTIVE_SPK_STATUSES_SQL = "('Batal', 'batal', 'Selesai', 'selesai', 'Siap Diambil', 'Diambil', 'Proses Cetak', 'Dalam Proses Cetak', 'Finishing', 'Quality Control', 'QC')";

// ── GET semua desainer + status ────────────────────────────────
router.get('/', verifyToken, async (req, res) => {
    try {
        const [designers] = await req.db.query(`
            SELECT u.id, u.name, u.username, u.is_active, u.created_at,
                   da.id AS active_assignment_id,
                   da.task_id AS active_task_id,
                   da.status AS assignment_status,
                   da.started_at,
                   da.assigned_at,
                   dt.id AS dp_task_exists,
                   s.id AS spk_task_exists
            FROM users u
            LEFT JOIN design_assignments da
                ON da.designer_id = u.id
                AND da.status IN ('ditugaskan','dikerjakan')
            LEFT JOIN dp_tasks dt
                ON da.task_id = dt.id
                AND dt.status NOT IN ${INACTIVE_DP_TASK_STATUSES_SQL}
            LEFT JOIN spk s
                ON da.task_id = s.id
                AND s.status NOT IN ${INACTIVE_SPK_STATUSES_SQL}
            WHERE u.role = 'desainer'
              AND u.is_active = 1
            ORDER BY u.name
        `);

        const map = {};
        designers.forEach(row => {
            if (!map[row.id]) {
                map[row.id] = {
                    id: row.id,
                    name: row.name,
                    username: row.username,
                    is_active: row.is_active,
                    created_at: row.created_at,
                    status_kerja: 'kosong',
                    active_task: null
                };
            }
            if (row.active_assignment_id && (row.dp_task_exists || row.spk_task_exists)) {
                map[row.id].status_kerja = 'sibuk';
                map[row.id].active_task = {
                    assignment_id: row.active_assignment_id,
                    task_id: row.active_task_id,
                    status: row.assignment_status,
                    started_at: row.started_at,
                    assigned_at: row.assigned_at
                };
            }
        });

        res.json(Object.values(map));
    } catch (e) {
        res.status(500).json({ message: 'Gagal mengambil data desainer', error: e.message });
    }
});

// ── POST tambah desainer ─────────────────────────────────────────────────
router.post('/', verifyToken, requireRole(['admin']), validate(createDesignerSchema), async (req, res) => {
    try {
        const { name, username, password } = req.body;

        const [existing] = await req.db.query('SELECT id FROM users WHERE username = ?', [username]);
        if (existing.length > 0) return res.status(409).json({ message: 'Username sudah digunakan' });

        const id = 'des-' + crypto.randomUUID().slice(0, 8);
        const hashed = await bcrypt.hash(password, 10);

        await req.db.query(
            `INSERT INTO users (id, name, username, password, role, is_active) VALUES (?, ?, ?, ?, 'desainer', 1)`,
            [id, name, username, hashed]
        );

        res.status(201).json({ message: 'Operator desain berhasil ditambahkan', id });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── PUT update desainer ───────────────────────────────────────────────────────
router.put('/:id', verifyToken, requireRole(['admin']), validate(updateDesignerSchema), async (req, res) => {
    try {
        const [existingRows] = await req.db.query("SELECT * FROM users WHERE id = ? AND role = 'desainer'", [req.params.id]);
        if (existingRows.length === 0) {
            return res.status(404).json({ message: 'Desainer tidak ditemukan' });
        }
        const existing = existingRows[0];

        const { name, username, is_active, isActive, password } = req.body;
        const mergedName = name !== undefined ? name : existing.name;
        const mergedUsername = username !== undefined ? username : existing.username;

        if (mergedUsername !== existing.username) {
            const [dup] = await req.db.query('SELECT id FROM users WHERE username = ? AND id != ?', [mergedUsername, req.params.id]);
            if (dup.length > 0) {
                return res.status(409).json({ message: 'Username sudah digunakan' });
            }
        }

        let activeVal = existing.is_active;
        if (isActive !== undefined) {
            activeVal = isActive ? 1 : 0;
        } else if (is_active !== undefined) {
            activeVal = (is_active === true || Number(is_active) === 1) ? 1 : 0;
        }

        if (password && password.trim().length > 0) {
            const hashed = await bcrypt.hash(password, 10);
            await req.db.query(
                `UPDATE users SET name = ?, username = ?, is_active = ?, password = ? WHERE id = ? AND role = 'desainer'`,
                [mergedName, mergedUsername, activeVal, hashed, req.params.id]
            );
        } else {
            await req.db.query(
                `UPDATE users SET name = ?, username = ?, is_active = ? WHERE id = ? AND role = 'desainer'`,
                [mergedName, mergedUsername, activeVal, req.params.id]
            );
        }
        res.json({ message: 'Data desainer berhasil diperbarui' });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── DELETE desainer ─────────────────────────────────────────────
router.delete('/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const [result] = await req.db.query(`UPDATE users SET is_active = 0 WHERE id = ? AND role = 'desainer'`, [req.params.id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Desainer tidak ditemukan' });
        }
        res.json({ message: 'Operator desain berhasil dinonaktifkan' });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── GET penugasan ────────────────────────────────────
router.get('/assignments', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT da.*, u.name AS designer_name
            FROM design_assignments da
            JOIN users u ON da.designer_id = u.id
            ORDER BY da.created_at DESC
            LIMIT 50
        `);
        res.json(rows);
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── POST tugaskan ─────────────────────────────────────────
router.post('/assign', verifyToken, requireRole(['admin', 'operator', 'desainer']), validate(assignDesignerSchema), async (req, res) => {
    try {
        const { task_id, designer_id } = req.body;

        const [designerRows] = await req.db.query(
            "SELECT id, name FROM users WHERE id = ? AND role = 'desainer' AND is_active = 1",
            [designer_id]
        );
        if (designerRows.length === 0) {
            return res.status(404).json({ message: 'Desainer aktif tidak ditemukan' });
        }

        const [dpTaskRows] = await req.db.query('SELECT id FROM dp_tasks WHERE id = ?', [task_id]);
        const [spkTaskRows] = await req.db.query('SELECT id FROM spk WHERE id = ?', [task_id]);
        if (dpTaskRows.length === 0 && spkTaskRows.length === 0) {
            return res.status(404).json({ message: 'Tugas (DP Task / SPK) tidak ditemukan' });
        }

        const [busy] = await req.db.query(
            `SELECT da.id
             FROM design_assignments da
             LEFT JOIN dp_tasks dt ON da.task_id = dt.id
             LEFT JOIN spk s ON da.task_id = s.id
             WHERE da.designer_id = ?
               AND da.status IN ('ditugaskan','dikerjakan')
               AND (dt.id IS NOT NULL OR s.id IS NOT NULL)
               AND (dt.id IS NULL OR dt.status NOT IN ${INACTIVE_DP_TASK_STATUSES_SQL})
               AND (s.id IS NULL OR s.status NOT IN ${INACTIVE_SPK_STATUSES_SQL})`,
            [designer_id]
        );
        if (busy.length > 0) return res.status(409).json({ message: 'Operator desain sedang sibuk' });

        const [existing] = await req.db.query(
            `SELECT id FROM design_assignments WHERE task_id = ? AND status IN ('ditugaskan','dikerjakan')`,
            [task_id]
        );
        if (existing.length > 0) return res.status(409).json({ message: 'Pesanan sudah ditugaskan' });

        const [result] = await req.db.query(
            `INSERT INTO design_assignments (task_id, designer_id, status) VALUES (?, ?, 'ditugaskan')`,
            [task_id, designer_id]
        );

        await req.db.query(
            `INSERT INTO activity_log (user_id, user_name, action, detail) VALUES (?, ?, ?, ?)`,
            [req.user.id, req.user.name, 'Tugaskan Desainer', `Pesanan ${task_id} ditugaskan ke ${designerRows[0].name}`]
        );

        res.status(201).json({ message: 'Pesanan berhasil ditugaskan', id: result.insertId });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── DELETE assignment ────────────────────────────────────────────────────────
router.delete('/assignments/:id', verifyToken, requireRole(['admin', 'operator']), async (req, res) => {
    try {
        const [existing] = await req.db.query('SELECT id FROM design_assignments WHERE id = ?', [req.params.id]);
        if (existing.length === 0) {
            return res.status(404).json({ message: 'Penugasan tidak ditemukan' });
        }
        await req.db.query('DELETE FROM design_assignments WHERE id = ?', [req.params.id]);
        res.json({ message: 'Penugasan berhasil dibatalkan dan dihapus' });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── GET tugas saya (atau semua jika admin/teknisi) ────────────────────────
router.get('/my-tasks', verifyToken, async (req, res) => {
    try {
        const role = (req.user.role || '').toLowerCase();
        let query = `
             SELECT da.*, u.name as designer_name,
                   COALESCE(dt.customerName, s.customer_name) as customerName,
                   COALESCE(dt.title, s.product_name) as title,
                   COALESCE(dt.material_name, s.specs_material) as material_name,
                   dt.dimensions_w, dt.dimensions_h,
                   COALESCE(dt.pesan_desainer, s.specs_notes) as pesan_desainer,
                   CASE WHEN dt.id IS NOT NULL THEN 'digital' ELSE 'offset' END as task_type
            FROM design_assignments da
            LEFT JOIN users u ON da.designer_id = u.id
            LEFT JOIN dp_tasks dt ON da.task_id = dt.id
            LEFT JOIN spk s ON da.task_id = s.id
            WHERE da.status NOT IN ('dibatalkan', 'selesai')
              AND (dt.id IS NOT NULL OR s.id IS NOT NULL)
              AND (dt.id IS NULL OR dt.status NOT IN ${INACTIVE_DP_TASK_STATUSES_SQL})
              AND (s.id IS NULL OR s.status NOT IN ${INACTIVE_SPK_STATUSES_SQL})
        `;
        const params = [];

        if (role === 'desainer') {
            query += ' AND da.designer_id = ?';
            params.push(req.user.id);
        }

        query += `
            ORDER BY
                CASE da.status
                    WHEN 'dikerjakan' THEN 1
                    WHEN 'ditugaskan' THEN 2
                    WHEN 'selesai' THEN 3
                    WHEN 'dibatalkan' THEN 4
                END,
                da.created_at DESC
            LIMIT 50
        `;

        const [rows] = await req.db.query(query, params);
        res.json(rows);
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── PATCH mulai desain ────────────────────────────────────────────────────────
router.patch('/tasks/:id/start', verifyToken, requireRole(['desainer', 'admin']), async (req, res) => {
    try {
        const [rows] = await req.db.query(`SELECT * FROM design_assignments WHERE id = ?`, [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ message: 'Penugasan tidak ditemukan' });
        if (req.user.role === 'desainer' && rows[0].designer_id !== req.user.id) {
            return res.status(403).json({ message: 'Akses Dilarang!' });
        }
        if (rows[0].status !== 'ditugaskan') return res.status(400).json({ message: 'Tugas tidak bisa dimulai' });

        await req.db.query(
            `UPDATE design_assignments SET status = 'dikerjakan', started_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
            [req.params.id]
        );
        await req.db.query(
            `INSERT INTO activity_log (user_id, user_name, action, detail) VALUES (?, ?, ?, ?)`,
            [req.user.id, req.user.name, 'Mulai Desain', `Operator mulai mengerjakan pesanan ${rows[0].task_id}`]
        );

        res.json({ message: 'Desain dimulai', started_at: new Date().toISOString() });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── PATCH selesai desain ──────────────────────────────────────────────────────
router.patch('/tasks/:id/finish', verifyToken, requireRole(['desainer', 'admin']), validate(finishDesignTaskSchema), async (req, res) => {
    try {
        const { catatan, file_hasil_desain } = req.body;
        const [rows] = await req.db.query(`SELECT * FROM design_assignments WHERE id = ?`, [req.params.id]);
        if (rows.length === 0) return res.status(404).json({ message: 'Penugasan tidak ditemukan' });
        if (req.user.role === 'desainer' && rows[0].designer_id !== req.user.id) {
            return res.status(403).json({ message: 'Akses Dilarang!' });
        }
        if (rows[0].status !== 'dikerjakan') return res.status(400).json({ message: 'Tugas tidak bisa diselesaikan' });

        await req.db.query(
            `UPDATE design_assignments SET status = 'selesai', finished_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP, catatan = ?, file_hasil_desain = ? WHERE id = ?`,
            [catatan || null, file_hasil_desain || null, req.params.id]
        );
        await req.db.query(
            `INSERT INTO activity_log (user_id, user_name, action, detail) VALUES (?, ?, ?, ?)`,
            [req.user.id, req.user.name, 'Selesai Desain', `Operator menyelesaikan desain pesanan ${rows[0].task_id}`]
        );

        res.json({ message: 'Desain selesai', finished_at: new Date().toISOString() });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

module.exports = router;
