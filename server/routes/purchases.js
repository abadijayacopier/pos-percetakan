const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { sqlGreatestZero, getConfigState } = require('../config/database');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { purchaseSchema } = require('../validations/purchaseSchema');
const { getJakartaTimestamp } = require('../utils/timezone');

// GET all purchases
router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query('SELECT * FROM purchases ORDER BY created_at DESC, id DESC');
        res.json(rows);
    } catch (err) {
        res.status(500).json({ message: 'Server Error' });
    }
});

// GET specific purchase
router.get('/:id', verifyToken, async (req, res) => {
    try {
        const [purchases] = await req.db.query('SELECT * FROM purchases WHERE id = ?', [req.params.id]);
        if (purchases.length === 0) return res.status(404).json({ message: 'Not found' });

        const [items] = await req.db.query('SELECT * FROM purchase_items WHERE purchase_id = ?', [req.params.id]);
        res.json({ ...purchases[0], items });
    } catch (err) {
        res.status(500).json({ message: 'Server Error' });
    }
});

// POST new purchase
router.post('/', verifyToken, requireRole(['admin', 'kasir']), validate(purchaseSchema), async (req, res) => {
    const conn = await req.db.getConnection();
    let txStarted = false;

    try {
        const { supplier_id, supplier_name, date, total_amount, payment_status, notes, items } = req.body;
        const purchaseDate = date || getJakartaTimestamp();
        const cfDate = purchaseDate.slice(0, 10);

        await conn.beginTransaction();
        txStarted = true;

        let resolvedSupplierName = supplier_name || 'Umum';
        if (supplier_id) {
            const [supRows] = await conn.query('SELECT id, name FROM suppliers WHERE id = ?', [supplier_id]);
            if (supRows.length === 0) {
                await conn.rollback();
                txStarted = false;
                return res.status(404).json({ message: 'Supplier tidak ditemukan' });
            }
            if (!supplier_name || supplier_name === 'Umum') {
                resolvedSupplierName = supRows[0].name;
            }
        }

        const purchase_id = 'PURC-' + crypto.randomUUID().slice(0, 8).toUpperCase() + '-' + crypto.randomBytes(2).toString('hex').toUpperCase();
        const invoice_no = 'INV-' + Date.now().toString().slice(-6) + '-' + crypto.randomBytes(3).toString('hex').toUpperCase();

        await conn.query(
            `INSERT INTO purchases (id, invoice_no, supplier_id, supplier_name, date, total_amount, payment_status, notes, user_id, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [purchase_id, invoice_no, supplier_id || null, resolvedSupplierName, purchaseDate, total_amount, payment_status, notes || null, req.user.id]
        );

        for (const item of items) {
            if (item.type === 'product') {
                const [upd] = await conn.query(
                    'UPDATE products SET stock = stock + ?, buy_price = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND COALESCE(is_deleted, 0) = 0',
                    [item.qty, item.cost, item.id]
                );
                if (upd.affectedRows === 0) {
                    await conn.rollback();
                    txStarted = false;
                    return res.status(404).json({ message: 'Produk tidak ditemukan' });
                }

                await conn.query(
                    `INSERT INTO purchase_items (purchase_id, item_type, item_id, item_name, qty, unit_cost, subtotal)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [purchase_id, item.type, item.id, item.name, item.qty, item.cost, item.subtotal]
                );

                await conn.query(
                    `INSERT INTO stock_movements (product_id, type, qty, reference, notes, date, created_at)
                     VALUES (?, 'in', ?, ?, 'Restock Barang Masuk', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                    [item.id, item.qty, purchase_id]
                );
            } else if (item.type === 'material') {
                const [upd] = await conn.query(
                    'UPDATE materials SET stok_saat_ini = stok_saat_ini + ?, harga_modal = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND is_active = 1',
                    [item.qty, item.cost, item.id]
                );
                if (upd.affectedRows === 0) {
                    await conn.rollback();
                    txStarted = false;
                    return res.status(404).json({ message: 'Bahan tidak ditemukan' });
                }

                await conn.query(
                    `INSERT INTO purchase_items (purchase_id, item_type, item_id, item_name, qty, unit_cost, subtotal)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [purchase_id, item.type, item.id, item.name, item.qty, item.cost, item.subtotal]
                );

                await conn.query(
                    `INSERT INTO material_movements (material_id, tipe, jumlah, satuan, referensi, catatan, user_id, tanggal, created_at)
                     VALUES (?, 'masuk', ?, ?, ?, 'Restock Barang Masuk', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
                    [item.id, item.qty, item.unit || 'pcs', purchase_id, req.user.id]
                );
            }
        }

        if (payment_status === 'lunas' && total_amount > 0) {
            const cfId = 'cf-' + crypto.randomUUID();
            await conn.query(
                `INSERT INTO cash_flow (id, date, type, category, amount, description, reference_id)
                 VALUES (?, ?, 'out', 'Pembelian', ?, ?, ?)`,
                [cfId, cfDate, total_amount, `Pembelian ${resolvedSupplierName} - ${invoice_no}`, purchase_id]
            );
        }

        await conn.query(
            'INSERT INTO activity_log (user_id, user_name, action, detail) VALUES (?, ?, ?, ?)',
            [req.user.id, req.user.name, 'ADD_PURCHASE', `Pembelian ${invoice_no} total Rp ${total_amount.toLocaleString('id-ID')} dari ${resolvedSupplierName}`]
        );

        await conn.commit();
        txStarted = false;
        res.status(201).json({ message: 'Pembelian berhasil dicatat', id: purchase_id, invoice_no });
    } catch (err) {
        if (txStarted) {
            try { await conn.rollback(); } catch (_) {}
        }
        console.error('Purchase POST error:', err);
        res.status(500).json({ message: 'Gagal mencatat pembelian' });
    } finally {
        conn.release();
    }
});

// DELETE a purchase
router.delete('/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    const conn = await req.db.getConnection();
    let txStarted = false;

    try {
        const purchaseId = req.params.id;
        const { dialect } = getConfigState();

        await conn.beginTransaction();
        txStarted = true;

        const [purchases] = await conn.query('SELECT * FROM purchases WHERE id = ?', [purchaseId]);
        if (purchases.length === 0) {
            await conn.rollback();
            txStarted = false;
            return res.status(404).json({ message: 'Pembelian tidak ditemukan' });
        }

        const purchase = purchases[0];
        const [items] = await conn.query('SELECT * FROM purchase_items WHERE purchase_id = ?', [purchaseId]);

        for (const item of items) {
            if (item.item_type === 'product') {
                await conn.query(
                    `UPDATE products SET stock = ${sqlGreatestZero('stock - ?', dialect)}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                    [item.qty, item.item_id]
                );
            } else if (item.item_type === 'material') {
                await conn.query(
                    `UPDATE materials SET stok_saat_ini = ${sqlGreatestZero('stok_saat_ini - ?', dialect)}, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
                    [item.qty, item.item_id]
                );
            }
        }

        await conn.query('DELETE FROM purchase_items WHERE purchase_id = ?', [purchaseId]);
        await conn.query('DELETE FROM cash_flow WHERE reference_id = ?', [purchaseId]);
        await conn.query('DELETE FROM purchases WHERE id = ?', [purchaseId]);

        await conn.query(
            'INSERT INTO activity_log (user_id, user_name, action, detail) VALUES (?, ?, ?, ?)',
            [req.user.id, req.user.name, 'DELETE_PURCHASE', `Hapus pembelian ${purchase.invoice_no}`]
        );

        await conn.commit();
        txStarted = false;
        res.json({ message: 'Pembelian berhasil dihapus' });
    } catch (err) {
        if (txStarted) {
            try { await conn.rollback(); } catch (_) {}
        }
        console.error('Purchase DELETE error:', err);
        res.status(500).json({ message: 'Gagal menghapus pembelian' });
    } finally {
        conn.release();
    }
});

module.exports = router;
