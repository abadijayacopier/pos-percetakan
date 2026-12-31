'use strict';
const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { sqlGreatestZero, getConfigState } = require('../config/database');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
    materialCreateSchema,
    materialUpdateSchema,
    materialStockSchema
} = require('../validations/materialSchema');

const DEFAULT_KATEGORI_BAHAN = ['digital', 'offset', 'atk', 'finishing'];
const DEFAULT_SATUAN_UNIT = ['lembar', 'roll', 'm2', 'pcs', 'box'];

const parseOptionList = (raw, fallback) => {
    if (!raw) return [...fallback];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            const cleaned = parsed.map((v) => String(v || '').trim()).filter(Boolean);
            return cleaned.length > 0 ? cleaned : [...fallback];
        }
    } catch (_) {
        // Fallback to defaults if setting JSON is malformed
    }
    return [...fallback];
};

const mergeUniqueOptions = (baseList, extraValues) => {
    const seen = new Set();
    const merged = [];
    for (const item of [...baseList, ...extraValues]) {
        const val = String(item || '').trim();
        if (!val) continue;
        const lower = val.toLowerCase();
        if (!seen.has(lower)) {
            seen.add(lower);
            merged.push(val);
        }
    }
    return merged;
};

// ── GET master options bahan (kategori_bahan & satuan_unit) ───────────────
router.get('/meta/options', verifyToken, async (req, res) => {
    try {
        const [settingRows] = await req.db.query(
            'SELECT `key`, `value` FROM settings WHERE `key` IN (?, ?)',
            ['master_kategori_bahan', 'master_satuan_unit']
        );
        const settingMap = Object.fromEntries(settingRows.map((r) => [r.key, r.value]));
        const baseKategori = parseOptionList(settingMap.master_kategori_bahan, DEFAULT_KATEGORI_BAHAN);
        const baseSatuan = parseOptionList(settingMap.master_satuan_unit, DEFAULT_SATUAN_UNIT);

        const [matRows] = await req.db.query(
            'SELECT DISTINCT kategori, satuan FROM materials WHERE is_active = 1'
        );

        const kategori_bahan = mergeUniqueOptions(
            baseKategori,
            matRows.map((r) => r.kategori)
        );
        const satuan_unit = mergeUniqueOptions(
            baseSatuan,
            matRows.map((r) => r.satuan)
        );

        res.json({ kategori_bahan, satuan_unit });
    } catch (e) {
        res.status(500).json({ message: 'Gagal memuat opsi bahan' });
    }
});

// ── GET semua bahan ────────────────────────────────────────────────────────
router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT m.*, m.updated_at AS updatedAt, s.name AS supplier_name
            FROM materials m
            LEFT JOIN suppliers s ON m.supplier_id = s.id
            WHERE m.is_active = 1
            ORDER BY m.kategori ASC, m.nama_bahan ASC
        `);
        res.json(rows);
    } catch (e) {
        res.status(500).json({ message: 'Gagal mengambil data bahan' });
    }
});

// ── GET satu bahan ─────────────────────────────────────────────────────────
router.get('/:id', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT m.*, m.updated_at AS updatedAt, s.name AS supplier_name
            FROM materials m
            LEFT JOIN suppliers s ON m.supplier_id = s.id
            WHERE m.id = ? AND m.is_active = 1
        `, [req.params.id]);

        if (!rows.length) return res.status(404).json({ message: 'Bahan tidak ditemukan' });
        res.json(rows[0]);
    } catch (e) {
        res.status(500).json({ message: 'Gagal mengambil data bahan' });
    }
});

// ── POST tambah bahan baru ────────────────────────────────────────────────
router.post('/', verifyToken, requireRole(['admin', 'operator']), validate(materialCreateSchema), async (req, res) => {
    try {
        const {
            nama_bahan, kategori, satuan, harga_modal, harga_jual,
            stok_saat_ini, stok_minimum, barcode, lokasi_rak, supplier_id, is_active
        } = req.body;
        const id = 'mat-' + crypto.randomUUID();

        await req.db.query(
            `INSERT INTO materials
             (id, nama_bahan, kategori, satuan, harga_modal, harga_jual, stok_saat_ini, stok_minimum, barcode, lokasi_rak, supplier_id, is_active, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [
                id, nama_bahan, kategori, satuan,
                harga_modal, harga_jual, stok_saat_ini, stok_minimum,
                barcode || null, lokasi_rak || null, supplier_id || null,
                is_active !== undefined ? is_active : 1
            ]
        );
        res.status(201).json({ message: 'Bahan berhasil ditambahkan', id });
    } catch (e) {
        res.status(500).json({ message: 'Gagal menambahkan bahan' });
    }
});

// ── PUT update bahan ───────────────────────────────────────────────────────
router.put('/:id', verifyToken, requireRole(['admin', 'operator']), validate(materialUpdateSchema), async (req, res) => {
    try {
        const {
            nama_bahan, kategori, satuan, harga_modal, harga_jual,
            stok_saat_ini, stok_minimum, is_active, barcode, lokasi_rak, supplier_id
        } = req.body;

        const [existing] = await req.db.query(
            'SELECT id, stok_saat_ini, is_active FROM materials WHERE id = ? AND is_active = 1',
            [req.params.id]
        );
        if (existing.length === 0) {
            return res.status(404).json({ message: 'Bahan tidak ditemukan' });
        }

        const nextStock = stok_saat_ini !== undefined ? stok_saat_ini : existing[0].stok_saat_ini;
        const nextActive = is_active !== undefined ? is_active : existing[0].is_active;

        const [result] = await req.db.query(
            `UPDATE materials
             SET nama_bahan=?, kategori=?, satuan=?, harga_modal=?, harga_jual=?,
                 stok_saat_ini=?, stok_minimum=?, is_active=?, barcode=?, lokasi_rak=?, supplier_id=?,
                 updated_at=CURRENT_TIMESTAMP
             WHERE id=? AND is_active = 1`,
            [
                nama_bahan, kategori, satuan, harga_modal, harga_jual,
                nextStock, stok_minimum, nextActive,
                barcode || null, lokasi_rak || null, supplier_id || null,
                req.params.id
            ]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Bahan tidak ditemukan' });
        }

        res.json({ message: 'Bahan berhasil diperbarui' });
    } catch (e) {
        res.status(500).json({ message: 'Gagal memperbarui bahan' });
    }
});

// ── DELETE bahan (soft-delete) ─────────────────────────────────────────────
router.delete('/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const [result] = await req.db.query(
            'UPDATE materials SET is_active = 0, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND is_active = 1',
            [req.params.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Bahan tidak ditemukan' });
        }
        res.json({ message: 'Bahan berhasil dinonaktifkan' });
    } catch (e) {
        res.status(500).json({ message: 'Gagal menonaktifkan bahan' });
    }
});

// ── POST penyesuaian stok (masuk / keluar / penyesuaian) ──────────────────
router.post('/:id/stok', verifyToken, requireRole(['admin', 'operator']), validate(materialStockSchema), async (req, res) => {
    const conn = await req.db.getConnection();
    let txStarted = false;
    try {
        const { tipe, jumlah, catatan } = req.body;
        const { dialect } = getConfigState();

        await conn.beginTransaction();
        txStarted = true;

        const [matRows] = await conn.query(
            'SELECT id, satuan FROM materials WHERE id = ? AND is_active = 1',
            [req.params.id]
        );
        if (matRows.length === 0) {
            await conn.rollback();
            txStarted = false;
            return res.status(404).json({ message: 'Bahan tidak ditemukan' });
        }

        if (tipe === 'masuk') {
            await conn.query(
                'UPDATE materials SET stok_saat_ini = stok_saat_ini + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [jumlah, req.params.id]
            );
        } else if (tipe === 'keluar') {
            await conn.query(
                `UPDATE materials SET stok_saat_ini = ${sqlGreatestZero('stok_saat_ini - ?', dialect)}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                [jumlah, req.params.id]
            );
        } else {
            await conn.query(
                'UPDATE materials SET stok_saat_ini = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [jumlah, req.params.id]
            );
        }

        await conn.query(
            `INSERT INTO material_movements (material_id, tipe, jumlah, satuan, catatan, user_id, tanggal, created_at)
             VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [req.params.id, tipe, jumlah, matRows[0].satuan || '-', catatan || null, req.user.id]
        );

        await conn.commit();
        txStarted = false;
        res.json({ message: 'Stok berhasil diperbarui' });
    } catch (e) {
        if (txStarted) {
            try { await conn.rollback(); } catch (_) {}
        }
        res.status(500).json({ message: 'Gagal memperbarui stok bahan' });
    } finally {
        conn.release();
    }
});

// ── GET riwayat mutasi stok ────────────────────────────────────────────────
router.get('/:id/movements', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(
            `SELECT mm.*, COALESCE(mm.tanggal, mm.created_at) AS tanggal, u.name AS user_name
             FROM material_movements mm
             LEFT JOIN users u ON mm.user_id = u.id
             WHERE mm.material_id = ?
             ORDER BY COALESCE(mm.tanggal, mm.created_at) DESC, mm.id DESC
             LIMIT 50`,
            [req.params.id]
        );
        res.json(rows);
    } catch (e) {
        res.status(500).json({ message: 'Gagal mengambil riwayat mutasi stok' });
    }
});

module.exports = router;
