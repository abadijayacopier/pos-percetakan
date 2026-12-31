'use strict';
const express = require('express');
const router = express.Router();
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { startDesignLogSchema, stopDesignLogSchema } = require('../validations/designLogSchema');

function toUtcSqlDatetime(d = new Date()) {
    return d.toISOString().slice(0, 19).replace('T', ' ');
}

function parseUtcTimestamp(val) {
    if (val instanceof Date) return val;
    const str = String(val || '').trim();
    if (!str) return new Date();
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(\.\d+)?$/.test(str)) {
        return new Date(str.replace(' ', 'T') + 'Z');
    }
    return new Date(str);
}

// ── Ambil tarif desain dari settings ──────────────────────────────────────
async function getTarif(db) {
    try {
        const [rows] = await db.query("SELECT value FROM settings WHERE `key`='tarif_desain_per_jam'");
        return parseInt(rows[0]?.value, 10) || 50000;
    } catch {
        return 50000;
    }
}

// ── GET sesi aktif user ────────────────────────────────
router.get('/active', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(
            `SELECT dl.*, oi.nama_item, o.order_number
             FROM design_logs dl
             JOIN order_items oi ON oi.id = dl.order_item_id
             JOIN orders o ON o.id = oi.order_id
             WHERE dl.technician_id = ? AND dl.end_time IS NULL
             ORDER BY dl.start_time DESC, dl.id DESC LIMIT 1`,
            [req.user.id]
        );
        res.json(rows[0] || null);
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── GET semua log untuk satu order_item ───────────────────────────────────
router.get('/item/:itemId', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(
            `SELECT dl.*, u.name AS technician_name
             FROM design_logs dl
             LEFT JOIN users u ON u.id = dl.technician_id
             WHERE dl.order_item_id = ?
             ORDER BY dl.start_time DESC, dl.id DESC`,
            [req.params.itemId]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── POST mulai sesi timer ─────────────────────────────────────────────────
router.post('/start', verifyToken, requireRole(['admin', 'desainer', 'teknisi', 'operator']), validate(startDesignLogSchema), async (req, res) => {
    try {
        const { order_item_id, catatan } = req.body;

        const [itemRows] = await req.db.query('SELECT id FROM order_items WHERE id = ?', [order_item_id]);
        if (itemRows.length === 0) {
            return res.status(404).json({ message: 'Order item tidak ditemukan' });
        }

        const [active] = await req.db.query(
            'SELECT id FROM design_logs WHERE technician_id = ? AND end_time IS NULL',
            [req.user.id]
        );
        if (active.length) {
            return res.status(409).json({ message: 'Masih ada sesi timer aktif.', active_id: active[0].id });
        }

        const tarif = await getTarif(req.db);
        const startTimeStr = toUtcSqlDatetime(new Date());
        const [result] = await req.db.query(
            `INSERT INTO design_logs (order_item_id, technician_id, start_time, tarif_per_jam, catatan)
             VALUES (?, ?, ?, ?, ?)`,
            [order_item_id, req.user.id, startTimeStr, tarif, catatan || null]
        );

        await req.db.query(
            `UPDATE production_status SET status = 'desain', operator_id = ?, updated_at = CURRENT_TIMESTAMP WHERE order_item_id = ?`,
            [req.user.id, order_item_id]
        );

        res.status(201).json({ message: 'Timer dimulai', id: result.insertId, tarif_per_jam: tarif });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── PATCH stop ──────────────────────────────────────────
router.patch('/:id/stop', verifyToken, requireRole(['admin', 'desainer', 'teknisi', 'operator']), validate(stopDesignLogSchema), async (req, res) => {
    const conn = await req.db.getConnection();
    try {
        await conn.beginTransaction();
        const { catatan } = req.body;
        const [rows] = await conn.query(
            'SELECT * FROM design_logs WHERE id = ? AND technician_id = ?',
            [req.params.id, req.user.id]
        );
        if (!rows.length) {
            await conn.rollback();
            return res.status(404).json({ message: 'Sesi tidak ditemukan' });
        }
        if (rows[0].total_durasi_menit !== null && rows[0].total_durasi_menit !== undefined) {
            await conn.rollback();
            return res.status(400).json({ message: 'Sesi sudah selesai' });
        }

        const logBefore = rows[0];
        const orderItemId = logBefore.order_item_id;
        const startDate = parseUtcTimestamp(logBefore.start_time);
        const tarif = Number(logBefore.tarif_per_jam) || 50000;
        const effectiveEndDate = logBefore.end_time ? parseUtcTimestamp(logBefore.end_time) : new Date();
        const elapsedMs = Math.max(0, effectiveEndDate.getTime() - startDate.getTime());
        const durationMin = Math.max(0, Math.ceil(elapsedMs / 60000));
        const biayaBaru = Math.max(0, Math.round((durationMin / 60) * tarif));
        const endTimeStr = toUtcSqlDatetime(effectiveEndDate);

        await conn.query(
            `UPDATE design_logs
             SET end_time = ?, catatan = COALESCE(?, catatan),
                 total_durasi_menit = COALESCE(total_durasi_menit, 0) + ?,
                 total_biaya_desain = COALESCE(total_biaya_desain, 0) + ?
             WHERE id = ?`,
            [endTimeStr, catatan || null, durationMin, biayaBaru, req.params.id]
        );

        if (orderItemId) {
            await conn.query(
                `UPDATE order_items SET design_cost = COALESCE(design_cost, 0) + ? WHERE id = ?`,
                [biayaBaru, orderItemId]
            );
            await conn.query(
                `UPDATE production_status SET status = 'approval', operator_id = ?, updated_at = CURRENT_TIMESTAMP WHERE order_item_id = ?`,
                [req.user.id, orderItemId]
            );
        }

        const [updatedRows] = await conn.query('SELECT * FROM design_logs WHERE id = ?', [req.params.id]);
        await conn.commit();
        res.json({ message: 'Timer selesai', log: updatedRows[0] || null });
    } catch (e) {
        await conn.rollback();
        res.status(500).json({ message: e.message });
    } finally {
        conn.release();
    }
});

// ── PATCH pause ───────────
router.patch('/:id/pause', verifyToken, requireRole(['admin', 'desainer', 'teknisi', 'operator']), async (req, res) => {
    try {
        const [rows] = await req.db.query(
            'SELECT id, end_time, total_durasi_menit FROM design_logs WHERE id = ? AND technician_id = ?',
            [req.params.id, req.user.id]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Sesi tidak ditemukan' });
        }
        if ((rows[0].total_durasi_menit !== null && rows[0].total_durasi_menit !== undefined) || rows[0].end_time) {
            return res.status(400).json({ message: 'Sesi sudah selesai atau dijeda' });
        }

        await req.db.query(
            'UPDATE design_logs SET end_time = ? WHERE id = ? AND technician_id = ? AND end_time IS NULL',
            [toUtcSqlDatetime(new Date()), req.params.id, req.user.id]
        );
        res.json({ message: 'Timer dijeda.' });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

// ── PATCH resume ──────────
router.patch('/:id/resume', verifyToken, requireRole(['admin', 'desainer', 'teknisi', 'operator']), async (req, res) => {
    try {
        const [rows] = await req.db.query(
            'SELECT id, order_item_id, start_time, end_time, total_durasi_menit FROM design_logs WHERE id = ? AND technician_id = ?',
            [req.params.id, req.user.id]
        );
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Sesi tidak ditemukan' });
        }
        const log = rows[0];
        if (log.total_durasi_menit !== null && log.total_durasi_menit !== undefined) {
            return res.status(400).json({ message: 'Sesi sudah selesai' });
        }
        if (!log.end_time) {
            return res.status(400).json({ message: 'Sesi sedang berjalan' });
        }

        const [active] = await req.db.query(
            'SELECT id FROM design_logs WHERE technician_id = ? AND end_time IS NULL AND id != ?',
            [req.user.id, req.params.id]
        );
        if (active.length) {
            return res.status(409).json({ message: 'Masih ada sesi timer aktif.', active_id: active[0].id });
        }

        const startDate = parseUtcTimestamp(log.start_time);
        const pausedDate = parseUtcTimestamp(log.end_time);
        const activeElapsedMs = Math.max(0, pausedDate.getTime() - startDate.getTime());
        const shiftedStart = new Date(Date.now() - activeElapsedMs);

        await req.db.query(
            'UPDATE design_logs SET start_time = ?, end_time = NULL WHERE id = ? AND technician_id = ?',
            [toUtcSqlDatetime(shiftedStart), req.params.id, req.user.id]
        );

        if (log.order_item_id) {
            await req.db.query(
                `UPDATE production_status SET status = 'desain', operator_id = ?, updated_at = CURRENT_TIMESTAMP WHERE order_item_id = ?`,
                [req.user.id, log.order_item_id]
            );
        }

        res.json({ message: 'Timer dilanjutkan.' });
    } catch (e) {
        res.status(500).json({ message: e.message });
    }
});

module.exports = router;
