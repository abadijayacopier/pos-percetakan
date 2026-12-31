'use strict';

const express = require('express');
const { z } = require('zod');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken } = require('../middleware/auth');

const transactionItemSchema = z.object({
  productId: z.string().uuid().optional().nullable(),
  productName: z.string().min(1),
  unit: z.string().default('pcs'),
  qty: z.coerce.number().positive(),
  unitPrice: z.coerce.number().min(0),
});

const createTransactionSchema = z.object({
  customerId: z.string().uuid().optional().nullable(),
  customerName: z.string().max(150).optional().nullable(),
  discount: z.coerce.number().min(0).default(0),
  tax: z.coerce.number().min(0).default(0),
  paidAmount: z.coerce.number().min(0),
  paymentMethod: z.enum(['cash', 'qris', 'transfer', 'debit']).default('cash'),
  notes: z.string().max(500).optional().nullable(),
  items: z.array(transactionItemSchema).min(1, 'Keranjang belanja tidak boleh kosong'),
});

// GET /api/transactions
router.get('/', verifyToken, async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit || 50), 100);
    const rows = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `SELECT t.id, t.invoice_number AS "invoiceNumber", t.customer_id AS "customerId",
                t.customer_name AS "customerName", t.subtotal, t.discount, t.tax, t.total,
                t.paid_amount AS "paidAmount", t.change_amount AS "changeAmount",
                t.remaining_amount AS "remainingAmount", t.payment_method AS "paymentMethod",
                t.payment_status AS "paymentStatus", t.notes, t.created_at AS "createdAt"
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
    const subtotal = body.items.reduce((sum, item) => sum + item.qty * item.unitPrice, 0);
    const total = Math.max(0, subtotal - body.discount + body.tax);
    const paidAmount = body.paidAmount;
    const changeAmount = Math.max(0, paidAmount - total);
    const remainingAmount = Math.max(0, total - paidAmount);
    const paymentStatus = remainingAmount === 0 ? 'paid' : paidAmount > 0 ? 'dp' : 'unpaid';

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
         RETURNING id, invoice_number AS "invoiceNumber", customer_name AS "customerName",
                   subtotal, discount, tax, total, paid_amount AS "paidAmount",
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
          body.paymentMethod,
          paymentStatus,
          body.notes || null,
        ]
      );
      const tx = txResult.rows[0];

      for (const item of body.items) {
        const lineSubtotal = item.qty * item.unitPrice;
        await client.query(
          `INSERT INTO transaction_items (transaction_id, product_id, product_name, unit, qty, unit_price, subtotal)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          [tx.id, item.productId || null, item.productName, item.unit, item.qty, item.unitPrice, lineSubtotal]
        );

        // Decrement stock for physical (non-service) products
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
        changeAmount: Number(tx.changeAmount),
        remainingAmount: Number(tx.remainingAmount),
        items: body.items,
      };
    });

    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
