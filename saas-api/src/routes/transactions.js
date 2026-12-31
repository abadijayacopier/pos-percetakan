'use strict';

const express = require('express');
const { z } = require('zod');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken } = require('../middleware/auth');

const rawItemSchema = z.object({
  productId: z.string().optional().nullable(),
  id: z.string().optional().nullable(),
  productName: z.string().optional(),
  name: z.string().optional(),
  unit: z.string().default('pcs'),
  qty: z.coerce.number().positive(),
  unitPrice: z.coerce.number().min(0).optional(),
  price: z.coerce.number().min(0).optional(),
});

const createTransactionSchema = z.object({
  customerId: z.string().optional().nullable(),
  customerName: z.string().max(150).optional().nullable(),
  discount: z.coerce.number().min(0).default(0),
  tax: z.coerce.number().min(0).default(0),
  paidAmount: z.coerce.number().min(0).optional(),
  paid: z.coerce.number().min(0).optional(),
  paymentMethod: z.string().optional(),
  paymentType: z.string().optional(),
  notes: z.string().max(500).optional().nullable(),
  items: z.array(rawItemSchema).min(1, 'Keranjang belanja tidak boleh kosong'),
});

function normalizePaymentMethod(raw) {
  const v = String(raw || 'cash').trim().toLowerCase();
  if (v === 'tunai' || v === 'cash') return 'cash';
  if (v === 'qris') return 'qris';
  if (v === 'transfer') return 'transfer';
  if (v === 'debit') return 'debit';
  if (v === 'cicilan' || v === 'hutang' || v === 'tempo') return 'cicilan';
  return v || 'cash';
}

// GET /api/transactions/fotocopy-prices
router.get('/fotocopy-prices', async (_req, res) => {
  return res.json([]);
});

// GET /api/transactions
router.get('/', verifyToken, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit || 100), 200);
    const rows = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `SELECT t.id, t.invoice_number AS "invoiceNumber", t.invoice_number AS "invoiceNo",
                t.customer_id AS "customerId", t.customer_name AS "customerName",
                t.subtotal, t.discount, t.tax, t.total,
                t.paid_amount AS "paidAmount", t.paid_amount AS paid,
                t.change_amount AS "changeAmount", t.remaining_amount AS "remainingAmount",
                t.payment_method AS "paymentMethod", t.payment_method AS "paymentType",
                t.payment_status AS "paymentStatus", t.payment_status AS status,
                t.notes, t.created_at AS "createdAt", t.created_at AS date
         FROM transactions t
         ORDER BY t.created_at DESC
         LIMIT $1`,
        [limit]
      );
      return r.rows.map((row) => ({
        ...row,
        subtotal: Number(row.subtotal),
        discount: Number(row.discount),
        tax: Number(row.tax),
        total: Number(row.total),
        paidAmount: Number(row.paidAmount),
        paid: Number(row.paid),
        changeAmount: Number(row.changeAmount),
        remainingAmount: Number(row.remainingAmount),
      }));
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

// POST /api/transactions
router.post('/', verifyToken, async (req, res, next) => {
  try {
    const body = createTransactionSchema.parse(req.body);
    const normalizedItems = body.items.map((item) => ({
      productId: item.productId || item.id || null,
      productName: (item.productName || item.name || 'Item').trim(),
      unit: item.unit || 'pcs',
      qty: item.qty,
      unitPrice: Number(item.unitPrice ?? item.price ?? 0),
    }));

    const subtotal = normalizedItems.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
    const total = Math.max(0, subtotal - body.discount + body.tax);
    const paidAmount = Number(body.paidAmount ?? body.paid ?? total);
    const changeAmount = Math.max(0, paidAmount - total);
    const remainingAmount = Math.max(0, total - paidAmount);
    const paymentStatus = remainingAmount === 0 ? 'paid' : paidAmount > 0 ? 'dp' : 'unpaid';
    const paymentMethod = normalizePaymentMethod(body.paymentMethod || body.paymentType);

    const now = new Date();
    const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const randPart = Math.floor(1000 + Math.random() * 9000);
    const invoiceNumber = `INV-${datePart}-${randPart}`;

    const created = await withTenant(req.tenantSchema, async (client) => {
      const txResult = await client.query(
        `INSERT INTO transactions
         (invoice_number, customer_id, customer_name, cashier_id, subtotal, discount, tax, total,
          paid_amount, change_amount, remaining_amount, payment_method, payment_status, notes)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         RETURNING id, invoice_number AS "invoiceNumber", invoice_number AS "invoiceNo",
                   customer_name AS "customerName", subtotal, discount, tax, total,
                   paid_amount AS "paidAmount", paid_amount AS paid,
                   change_amount AS "changeAmount", remaining_amount AS "remainingAmount",
                   payment_method AS "paymentMethod", payment_status AS "paymentStatus",
                   created_at AS "createdAt"`,
        [
          invoiceNumber,
          body.customerId || null,
          body.customerName || 'Pelanggan Umum',
          req.user.userId,
          subtotal,
          body.discount,
          body.tax,
          total,
          paidAmount,
          changeAmount,
          remainingAmount,
          paymentMethod,
          paymentStatus,
          body.notes || null,
        ]
      );
      const tx = txResult.rows[0];

      for (const item of normalizedItems) {
        const lineSubtotal = item.qty * item.unitPrice;
        await client.query(
          `INSERT INTO transaction_items (transaction_id, product_id, product_name, unit, qty, unit_price, subtotal)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [tx.id, item.productId, item.productName, item.unit, item.qty, item.unitPrice, lineSubtotal]
        );

        if (item.productId) {
          await client.query(
            `UPDATE products
             SET stock = GREATEST(0, stock - $1), updated_at = NOW()
             WHERE id = $2 AND is_service = FALSE`,
            [item.qty, item.productId]
          );
        }
      }

      return {
        ...tx,
        subtotal: Number(tx.subtotal),
        discount: Number(tx.discount),
        tax: Number(tx.tax),
        total: Number(tx.total),
        paidAmount: Number(tx.paidAmount),
        paid: Number(tx.paid),
        changeAmount: Number(tx.changeAmount),
        remainingAmount: Number(tx.remainingAmount),
        items: normalizedItems,
      };
    });

    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

// PUT /api/transactions/:id/pay - Pelunasan piutang / cicilan
router.put('/:id/pay', verifyToken, async (req, res, next) => {
  try {
    const amount = Number(req.body?.amount ?? req.body?.paidAmount ?? 0);
    if (amount <= 0) return res.status(400).json({ message: 'Nominal pembayaran harus lebih dari 0.' });

    const updated = await withTenant(req.tenantSchema, async (client) => {
      const existing = await client.query('SELECT id, total, paid_amount FROM transactions WHERE id = $1', [req.params.id]);
      if (existing.rowCount === 0) return null;
      const tx = existing.rows[0];
      const newPaid = Number(tx.paid_amount) + amount;
      const total = Number(tx.total);
      const remaining = Math.max(0, total - newPaid);
      const status = remaining === 0 ? 'paid' : 'dp';

      const r = await client.query(
        `UPDATE transactions
         SET paid_amount = $1, remaining_amount = $2, payment_status = $3
         WHERE id = $4
         RETURNING id, invoice_number AS "invoiceNumber", total, paid_amount AS "paidAmount",
                   remaining_amount AS "remainingAmount", payment_status AS "paymentStatus"`,
        [newPaid, remaining, status, req.params.id]
      );
      return r.rows[0];
    });

    if (!updated) return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/transactions/:id
router.delete('/:id', verifyToken, async (req, res, next) => {
  try {
    const deleted = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query('DELETE FROM transactions WHERE id = $1 RETURNING id', [req.params.id]);
      return r.rowCount > 0;
    });
    if (!deleted) return res.status(404).json({ message: 'Transaksi tidak ditemukan.' });
    return res.json({ message: 'Transaksi berhasil dihapus.' });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
