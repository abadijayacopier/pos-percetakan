'use strict';

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { openShiftSchema, closeShiftSchema } = require('../validations/shiftSchema');
const { getJakartaTimestamp } = require('../utils/timezone');

async function computeShiftSummary(db, shift) {
    const [trxRows] = await db.query(
        `SELECT id, total, paid, change_amount, payment_type, status
         FROM transactions
         WHERE shift_id = ? AND COALESCE(status, '') NOT IN ('void', 'batal', 'pending')`,
        [shift.id]
    );

    const salesByMethod = {};
    let totalSales = 0;
    let totalCollected = 0;
    let cashSales = 0;

    for (const row of trxRows) {
        const trxTotal = Number(row.total || 0);
        const trxPaid = Number(row.paid || 0);
        const collected = Math.min(trxPaid, trxTotal);
        const rawMethod = String(row.payment_type || 'tunai').trim() || 'tunai';
        const methodKey = rawMethod.toLowerCase();

        totalSales += trxTotal;
        totalCollected += collected;

        if (!salesByMethod[methodKey]) {
            salesByMethod[methodKey] = { method: methodKey, count: 0, total: 0, collected: 0 };
        }
        salesByMethod[methodKey].count += 1;
        salesByMethod[methodKey].total += trxTotal;
        salesByMethod[methodKey].collected += collected;

        if (methodKey === 'tunai' || methodKey === 'cash') {
            cashSales += collected;
        }
    }

    const openingCash = Number(shift.opening_cash || 0);
    const nonCashSales = Math.max(0, totalCollected - cashSales);
    const expectedCash = openingCash + cashSales;
    const closingCash = shift.closing_cash !== null && shift.closing_cash !== undefined
        ? Number(shift.closing_cash)
        : null;
    const discrepancy = (shift.status === 'closed' && closingCash !== null)
        ? closingCash - expectedCash
        : null;

    return {
        opening_cash: openingCash,
        closing_cash: closingCash,
        expected_cash: expectedCash,
        discrepancy,
        cash_sales: cashSales,
        non_cash_sales: nonCashSales,
        total_sales: totalSales,
        total_collected: totalCollected,
        transaction_count: trxRows.length,
        sales_by_method: salesByMethod,
        payment_breakdown: Object.values(salesByMethod)
    };
}

// 1. GET /api/shifts/current — Active open shift for logged-in user
router.get('/current', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(
            `SELECT * FROM cashier_shifts
             WHERE user_id = ? AND status = 'open'
             ORDER BY opened_at DESC LIMIT 1`,
            [req.user.id]
        );

        if (rows.length === 0) {
            return res.json(null);
        }

        const shift = rows[0];
        const summary = await computeShiftSummary(req.db, shift);
        return res.json({
            ...shift,
            ...summary
        });
    } catch (error) {
        console.error('GET /api/shifts/current error:', error);
        return res.status(500).json({ message: 'Gagal memuat shift kasir saat ini' });
    }
});

// 2. GET /api/shifts — List shifts (all for admin, own for non-admin)
router.get('/', verifyToken, async (req, res) => {
    try {
        const isAdmin = req.user.role === 'admin';
        const sql = isAdmin
            ? 'SELECT * FROM cashier_shifts ORDER BY opened_at DESC LIMIT 100'
            : 'SELECT * FROM cashier_shifts WHERE user_id = ? ORDER BY opened_at DESC LIMIT 100';
        const params = isAdmin ? [] : [req.user.id];

        const [rows] = await req.db.query(sql, params);
        return res.json(rows);
    } catch (error) {
        console.error('GET /api/shifts error:', error);
        return res.status(500).json({ message: 'Gagal memuat daftar shift' });
    }
});

// 3. POST /api/shifts/open — Open a new shift
router.post('/open', verifyToken, requireRole(['kasir', 'admin']), validate(openShiftSchema), async (req, res) => {
    const conn = await req.db.getConnection();
    let txStarted = false;

    try {
        await conn.beginTransaction();
        txStarted = true;

        const [existing] = await conn.query(
            `SELECT id FROM cashier_shifts WHERE user_id = ? AND status = 'open' LIMIT 1`,
            [req.user.id]
        );
        if (existing.length > 0) {
            await conn.rollback();
            txStarted = false;
            return res.status(409).json({
                error: 'Shift masih terbuka',
                message: 'Anda masih memiliki shift kasir yang terbuka. Tutup shift sebelumnya terlebih dahulu.'
            });
        }

        const id = 'shf-' + crypto.randomUUID();
        const openedAt = getJakartaTimestamp();
        const openingCash = Number(req.body.opening_cash);
        const notes = req.body.notes || null;
        const userName = req.user.name || req.user.username || 'Kasir';

        await conn.query(
            `INSERT INTO cashier_shifts
             (id, user_id, user_name, opening_cash, status, notes, opened_at)
             VALUES (?, ?, ?, ?, 'open', ?, ?)`,
            [id, req.user.id, userName, openingCash, notes, openedAt]
        );

        await conn.query(
            'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [req.user.id, userName, 'OPEN_SHIFT', 'CashierShift', `Buka shift ${id} modal Rp ${openingCash}`, req.ip || null]
        ).catch(() => {});

        await conn.commit();
        txStarted = false;

        return res.status(201).json({
            message: 'Shift kasir berhasil dibuka',
            id,
            user_id: req.user.id,
            user_name: userName,
            opening_cash: openingCash,
            closing_cash: null,
            expected_cash: openingCash,
            discrepancy: null,
            status: 'open',
            notes,
            opened_at: openedAt,
            closed_at: null
        });
    } catch (error) {
        if (txStarted) {
            try { await conn.rollback(); } catch (_) {}
        }
        console.error('POST /api/shifts/open error:', error);
        return res.status(500).json({ message: 'Gagal membuka shift kasir' });
    } finally {
        conn.release();
    }
});

// 4. POST /api/shifts/close — Close an open shift
router.post('/close', verifyToken, requireRole(['kasir', 'admin']), validate(closeShiftSchema), async (req, res) => {
    const conn = await req.db.getConnection();
    let txStarted = false;

    try {
        await conn.beginTransaction();
        txStarted = true;

        const { closing_cash, shift_id, notes } = req.body;
        let shift = null;

        if (shift_id) {
            const [rows] = await conn.query('SELECT * FROM cashier_shifts WHERE id = ?', [shift_id]);
            if (rows.length === 0) {
                await conn.rollback();
                txStarted = false;
                return res.status(404).json({ message: 'Shift tidak ditemukan' });
            }
            shift = rows[0];
            if (req.user.role !== 'admin' && shift.user_id !== req.user.id) {
                await conn.rollback();
                txStarted = false;
                return res.status(403).json({ message: 'Anda tidak memiliki izin menutup shift kasir lain' });
            }
            if (shift.status === 'closed') {
                await conn.rollback();
                txStarted = false;
                return res.status(409).json({
                    error: 'Shift sudah ditutup',
                    message: 'Shift kasir ini sudah ditutup sebelumnya'
                });
            }
        } else {
            const [rows] = await conn.query(
                `SELECT * FROM cashier_shifts
                 WHERE user_id = ? AND status = 'open'
                 ORDER BY opened_at DESC LIMIT 1`,
                [req.user.id]
            );
            if (rows.length === 0) {
                await conn.rollback();
                txStarted = false;
                return res.status(409).json({
                    error: 'Tidak ada shift terbuka',
                    message: 'Tidak ada shift kasir yang sedang terbuka'
                });
            }
            shift = rows[0];
        }

        const summary = await computeShiftSummary(conn, shift);
        const closingCash = Number(closing_cash);
        const expectedCash = summary.expected_cash;
        const discrepancy = closingCash - expectedCash;
        const closedAt = getJakartaTimestamp();
        const nextNotes = notes !== undefined && notes !== null ? notes : shift.notes;

        const [upd] = await conn.query(
            `UPDATE cashier_shifts
             SET closing_cash = ?, expected_cash = ?, discrepancy = ?, status = 'closed', notes = ?, closed_at = ?
             WHERE id = ? AND status = 'open'`,
            [closingCash, expectedCash, discrepancy, nextNotes || null, closedAt, shift.id]
        );
        if (upd.affectedRows === 0) {
            await conn.rollback();
            txStarted = false;
            return res.status(409).json({ message: 'Shift sudah ditutup sebelumnya' });
        }

        await conn.query(
            'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [
                req.user.id,
                req.user.name || req.user.username || 'Kasir',
                'CLOSE_SHIFT',
                'CashierShift',
                `Tutup shift ${shift.id}: Kas Akhir ${closingCash}, Ekspektasi ${expectedCash}, Selisih ${discrepancy}`,
                req.ip || null
            ]
        ).catch(() => {});

        await conn.commit();
        txStarted = false;

        const updatedShift = {
            ...shift,
            closing_cash: closingCash,
            expected_cash: expectedCash,
            discrepancy,
            status: 'closed',
            notes: nextNotes || null,
            closed_at: closedAt
        };

        return res.json({
            message: 'Shift kasir berhasil ditutup',
            ...updatedShift,
            ...summary,
            closing_cash: closingCash,
            expected_cash: expectedCash,
            discrepancy
        });
    } catch (error) {
        if (txStarted) {
            try { await conn.rollback(); } catch (_) {}
        }
        console.error('POST /api/shifts/close error:', error);
        return res.status(500).json({ message: 'Gagal menutup shift kasir' });
    } finally {
        conn.release();
    }
});

// 5. GET /api/shifts/:id/summary — Detailed summary for a shift
router.get('/:id/summary', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query('SELECT * FROM cashier_shifts WHERE id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Shift tidak ditemukan' });
        }

        const shift = rows[0];
        if (req.user.role !== 'admin' && shift.user_id !== req.user.id) {
            return res.status(403).json({ message: 'Anda tidak memiliki akses ke ringkasan shift ini' });
        }

        const summary = await computeShiftSummary(req.db, shift);
        if (shift.status === 'closed') {
            return res.json({
                shift,
                ...shift,
                ...summary,
                expected_cash: shift.expected_cash !== null && shift.expected_cash !== undefined
                    ? Number(shift.expected_cash)
                    : summary.expected_cash,
                discrepancy: shift.discrepancy !== null && shift.discrepancy !== undefined
                    ? Number(shift.discrepancy)
                    : summary.discrepancy,
                closing_cash: shift.closing_cash !== null && shift.closing_cash !== undefined
                    ? Number(shift.closing_cash)
                    : summary.closing_cash,
                live_summary: summary
            });
        }
        return res.json({
            shift,
            ...shift,
            ...summary
        });
    } catch (error) {
        console.error('GET /api/shifts/:id/summary error:', error);
        return res.status(500).json({ message: 'Gagal memuat ringkasan shift' });
    }
});

module.exports = router;
