const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { supplierSchema } = require('../validations/supplierSchema');

// GET all suppliers
router.get('/', verifyToken, requireRole(['admin', 'kasir', 'operator']), async (req, res) => {
    try {
        const [rows] = await req.db.query('SELECT * FROM suppliers ORDER BY created_at DESC, name ASC');
        res.json({
            status: 'success',
            data: rows
        });
    } catch (error) {
        res.status(500).json({ status: 'error', message: 'Terjadi kesalahan pada server' });
    }
});

// POST add new supplier
router.post('/', verifyToken, requireRole(['admin', 'kasir', 'operator']), validate(supplierSchema), async (req, res) => {
    try {
        const { name, contact_person, phone, address, notes } = req.body;
        const id = 'sup-' + crypto.randomUUID();
        const normalized = {
            id,
            name,
            contact_person: contact_person || null,
            phone: phone || null,
            address: address || null,
            notes: notes || null
        };

        await req.db.query(
            `INSERT INTO suppliers (id, name, contact_person, phone, address, notes, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [normalized.id, normalized.name, normalized.contact_person, normalized.phone, normalized.address, normalized.notes]
        );

        res.status(201).json({
            status: 'success',
            message: 'Supplier berhasil ditambahkan',
            data: normalized
        });
    } catch (error) {
        res.status(500).json({ status: 'error', message: 'Gagal menambahkan supplier' });
    }
});

// PUT update supplier
router.put('/:id', verifyToken, requireRole(['admin', 'kasir', 'operator']), validate(supplierSchema), async (req, res) => {
    try {
        const { id } = req.params;
        const { name, contact_person, phone, address, notes } = req.body;

        const [result] = await req.db.query(
            `UPDATE suppliers
             SET name = ?, contact_person = ?, phone = ?, address = ?, notes = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [name, contact_person || null, phone || null, address || null, notes || null, id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ status: 'error', message: 'Supplier tidak ditemukan' });
        }

        res.json({ status: 'success', message: 'Supplier berhasil diperbarui' });
    } catch (error) {
        res.status(500).json({ status: 'error', message: 'Gagal memperbarui supplier' });
    }
});

// DELETE supplier
router.delete('/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;
        const [existing] = await req.db.query('SELECT id FROM suppliers WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ status: 'error', message: 'Supplier tidak ditemukan' });
        }

        const [purchaseRefs] = await req.db.query('SELECT COUNT(*) AS cnt FROM purchases WHERE supplier_id = ?', [id]);
        const [materialRefs] = await req.db.query('SELECT COUNT(*) AS cnt FROM materials WHERE supplier_id = ?', [id]);
        if (Number(purchaseRefs[0]?.cnt || 0) > 0 || Number(materialRefs[0]?.cnt || 0) > 0) {
            return res.status(409).json({
                status: 'error',
                message: 'Supplier tidak dapat dihapus karena masih digunakan pada data pembelian atau bahan'
            });
        }

        const [result] = await req.db.query('DELETE FROM suppliers WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ status: 'error', message: 'Supplier tidak ditemukan' });
        }

        res.json({ status: 'success', message: 'Supplier berhasil dihapus' });
    } catch (error) {
        res.status(500).json({ status: 'error', message: 'Gagal menghapus supplier' });
    }
});

module.exports = router;
