const express = require('express');
const router = express.Router();
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { createHandoverSchema, updateHandoverSchema } = require('../validations/handoverSchema');

function mapHandoverRow(r) {
    return {
        id: r.id,
        transactionId: r.transaction_id,
        invoiceNo: r.invoice_no,
        customerName: r.customer_name,
        receiverName: r.receiver_name,
        receiverPhone: r.receiver_phone,
        notes: r.notes,
        handoverDate: r.handover_date,
        handoverBy: r.handover_by
    };
}

function formatSqlDateTime(input) {
    const dt = input ? new Date(input) : new Date();
    if (Number.isNaN(dt.getTime())) {
        return null;
    }
    return dt.toISOString().slice(0, 19).replace('T', ' ');
}

router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query('SELECT * FROM handovers ORDER BY handover_date DESC, id DESC');
        res.json(rows.map(mapHandoverRow));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

router.get('/:id', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query('SELECT * FROM handovers WHERE id = ?', [req.params.id]);
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Data serah terima tidak ditemukan' });
        }
        res.json(mapHandoverRow(rows[0]));
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

router.post('/', verifyToken, requireRole(['admin', 'kasir', 'operator']), validate(createHandoverSchema), async (req, res) => {
    try {
        const { transactionId, invoiceNo, customerName, receiverName, receiverPhone, notes, handoverDate, handoverBy } = req.body;

        const formattedDate = formatSqlDateTime(handoverDate);
        if (!formattedDate) {
            return res.status(400).json({ message: 'Format tanggal serah terima tidak valid' });
        }

        const [trxRows] = await req.db.query(
            'SELECT id, invoice_no, customer_name FROM transactions WHERE id = ?',
            [transactionId]
        );
        if (trxRows.length === 0) {
            return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
        }
        const trx = trxRows[0];

        const [dupRows] = await req.db.query('SELECT id FROM handovers WHERE transaction_id = ?', [transactionId]);
        if (dupRows.length > 0) {
            return res.status(409).json({ message: 'Serah terima untuk transaksi ini sudah tercatat' });
        }

        const finalInvoiceNo = invoiceNo || trx.invoice_no || null;
        const finalCustomerName = customerName || trx.customer_name || null;
        const finalHandoverBy = handoverBy || req.user.name || null;

        const [result] = await req.db.query(`
            INSERT INTO handovers (
                transaction_id, invoice_no, customer_name, receiver_name,
                receiver_phone, notes, handover_date, handover_by
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            transactionId,
            finalInvoiceNo,
            finalCustomerName,
            receiverName,
            receiverPhone || null,
            notes || null,
            formattedDate,
            finalHandoverBy
        ]);

        res.status(201).json({
            id: result.insertId,
            transactionId,
            invoiceNo: finalInvoiceNo,
            customerName: finalCustomerName,
            receiverName,
            receiverPhone: receiverPhone || null,
            notes: notes || null,
            handoverDate: formattedDate,
            handoverBy: finalHandoverBy,
            message: 'Handover created successfully'
        });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

router.put('/:id', verifyToken, requireRole(['admin', 'kasir', 'operator']), validate(updateHandoverSchema), async (req, res) => {
    try {
        const [existingRows] = await req.db.query('SELECT * FROM handovers WHERE id = ?', [req.params.id]);
        if (existingRows.length === 0) {
            return res.status(404).json({ message: 'Data serah terima tidak ditemukan' });
        }
        const existing = existingRows[0];

        const { receiverName, receiverPhone, notes, handoverDate, handoverBy } = req.body;
        let formattedDate = existing.handover_date;
        if (handoverDate !== undefined && handoverDate !== null && handoverDate !== '') {
            formattedDate = formatSqlDateTime(handoverDate);
            if (!formattedDate) {
                return res.status(400).json({ message: 'Format tanggal serah terima tidak valid' });
            }
        }

        const mergedReceiverName = receiverName !== undefined ? receiverName : existing.receiver_name;
        const mergedReceiverPhone = receiverPhone !== undefined ? (receiverPhone || null) : existing.receiver_phone;
        const mergedNotes = notes !== undefined ? (notes || null) : existing.notes;
        const mergedHandoverBy = handoverBy !== undefined ? (handoverBy || null) : existing.handover_by;

        await req.db.query(`
            UPDATE handovers
            SET receiver_name = ?, receiver_phone = ?, notes = ?, handover_date = ?, handover_by = ?
            WHERE id = ?
        `, [mergedReceiverName, mergedReceiverPhone, mergedNotes, formattedDate, mergedHandoverBy, req.params.id]);

        res.json({ message: 'Data serah terima berhasil diperbarui' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

router.delete('/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const [result] = await req.db.query('DELETE FROM handovers WHERE id = ?', [req.params.id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Data serah terima tidak ditemukan' });
        }
        res.json({ message: 'Data serah terima berhasil dihapus' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
});

module.exports = router;
