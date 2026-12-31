'use strict';

const express = require('express');
const { z } = require('zod');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken } = require('../middleware/auth');

const ALLOWED_STATUSES = ['pending', 'design', 'printing', 'finishing', 'ready', 'picked_up', 'cancelled'];

const createSpkSchema = z.object({
  customerId: z.string().uuid().optional().nullable(),
  customerName: z.string().min(1, 'Nama pelanggan wajib diisi').max(150),
  customerPhone: z.string().max(40).optional().nullable(),
  customerCompany: z.string().max(150).optional().nullable(),
  productName: z.string().min(1, 'Nama produk wajib diisi').max(150),
  productQty: z.coerce.number().positive().default(1),
  productUnit: z.string().max(30).default('pcs'),
  kategori: z.string().max(60).default('Cetak Digital'),
  specsMaterial: z.string().max(300).optional().nullable(),
  specsFinishing: z.string().max(300).optional().nullable(),
  specsNotes: z.string().max(500).optional().nullable(),
  fileUrl: z.string().url().optional().nullable(),
  biayaCetak: z.coerce.number().min(0).default(0),
  biayaMaterial: z.coerce.number().min(0).default(0),
  biayaFinishing: z.coerce.number().min(0).default(0),
  biayaDesain: z.coerce.number().min(0).default(0),
  biayaLainnya: z.coerce.number().min(0).default(0),
  dpAmount: z.coerce.number().min(0).default(0),
  priority: z.enum(['Rendah', 'Normal', 'Tinggi', 'Urgent']).default('Normal'),
  deadline: z.string().optional().nullable(),
});

const statusUpdateSchema = z.object({
  status: z.enum(ALLOWED_STATUSES),
  note: z.string().max(300).optional().nullable(),
});

function formatSpk(row) {
  return {
    ...row,
    productQty: Number(row.productQty),
    biayaCetak: Number(row.biayaCetak),
    biayaMaterial: Number(row.biayaMaterial),
    biayaFinishing: Number(row.biayaFinishing),
    biayaDesain: Number(row.biayaDesain),
    biayaLainnya: Number(row.biayaLainnya),
    totalAmount: Number(row.totalAmount),
    dpAmount: Number(row.dpAmount),
    remainingAmount: Number(row.remainingAmount),
  };
}

// GET /api/spk
router.get('/', verifyToken, async (req, res, next) => {
  try {
    const status = String(req.query.status || '').trim();
    const search = String(req.query.search || '').trim();

    const data = await withTenant(req.tenantSchema, async (client) => {
      const params = [];
      let sql = `
        SELECT id, spk_number AS "spkNumber", customer_id AS "customerId",
               customer_name AS "customerName", customer_phone AS "customerPhone",
               customer_company AS "customerCompany", product_name AS "productName",
               product_qty AS "productQty", product_unit AS "productUnit", kategori,
               specs_material AS "specsMaterial", specs_finishing AS "specsFinishing",
               specs_notes AS "specsNotes", file_url AS "fileUrl",
               biaya_cetak AS "biayaCetak", biaya_material AS "biayaMaterial",
               biaya_finishing AS "biayaFinishing", biaya_desain AS "biayaDesain",
               biaya_lainnya AS "biayaLainnya", total_amount AS "totalAmount",
               dp_amount AS "dpAmount", remaining_amount AS "remainingAmount",
               priority, status, deadline, created_at AS "createdAt"
        FROM spk
        WHERE 1=1
      `;

      if (status && status !== 'all' && status !== 'Semua') {
        params.push(status);
        sql += ` AND status = $${params.length}`;
      }
      if (search) {
        params.push(`%${search.toLowerCase()}%`);
        sql += ` AND (LOWER(spk_number) LIKE $${params.length} OR LOWER(customer_name) LIKE $${params.length} OR LOWER(product_name) LIKE $${params.length})`;
      }
      sql += ' ORDER BY created_at DESC';

      const rowsRes = await client.query(sql, params);
      const summaryRes = await client.query('SELECT status, COUNT(*)::int AS count FROM spk GROUP BY status');

      const byStatus = {};
      let total = 0;
      for (const r of summaryRes.rows) {
        byStatus[r.status] = r.count;
        total += r.count;
      }

      return {
        data: rowsRes.rows.map(formatSpk),
        summary: { total, byStatus },
      };
    });

    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

// POST /api/spk
router.post('/', verifyToken, async (req, res, next) => {
  try {
    const body = createSpkSchema.parse(req.body);
    const totalAmount =
      body.biayaCetak + body.biayaMaterial + body.biayaFinishing + body.biayaDesain + body.biayaLainnya;
    const remainingAmount = Math.max(0, totalAmount - body.dpAmount);

    const now = new Date();
    const datePart = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}`;
    const spkNumber = `SPK-${datePart}-${Math.floor(1000 + Math.random() * 9000)}`;

    const created = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `INSERT INTO spk
         (spk_number, customer_id, customer_name, customer_phone, customer_company,
          product_name, product_qty, product_unit, kategori, specs_material, specs_finishing,
          specs_notes, file_url, biaya_cetak, biaya_material, biaya_finishing, biaya_desain,
          biaya_lainnya, total_amount, dp_amount, remaining_amount, priority, status, deadline)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,'pending',$23)
         RETURNING id, spk_number AS "spkNumber", customer_name AS "customerName",
                   customer_phone AS "customerPhone", customer_company AS "customerCompany",
                   product_name AS "productName", product_qty AS "productQty",
                   product_unit AS "productUnit", kategori, specs_material AS "specsMaterial",
                   specs_finishing AS "specsFinishing", specs_notes AS "specsNotes",
                   file_url AS "fileUrl", biaya_cetak AS "biayaCetak", biaya_material AS "biayaMaterial",
                   biaya_finishing AS "biayaFinishing", biaya_desain AS "biayaDesain",
                   biaya_lainnya AS "biayaLainnya", total_amount AS "totalAmount",
                   dp_amount AS "dpAmount", remaining_amount AS "remainingAmount",
                   priority, status, deadline, created_at AS "createdAt"`,
        [
          spkNumber,
          body.customerId || null,
          body.customerName,
          body.customerPhone || null,
          body.customerCompany || null,
          body.productName,
          body.productQty,
          body.productUnit,
          body.kategori,
          body.specsMaterial || null,
          body.specsFinishing || null,
          body.specsNotes || null,
          body.fileUrl || null,
          body.biayaCetak,
          body.biayaMaterial,
          body.biayaFinishing,
          body.biayaDesain,
          body.biayaLainnya,
          totalAmount,
          body.dpAmount,
          remainingAmount,
          body.priority,
          body.deadline || null,
        ]
      );

      await client.query(
        'INSERT INTO spk_logs (spk_id, status, note, updated_by) VALUES ($1, $2, $3, $4)',
        [r.rows[0].id, 'pending', 'SPK dibuat', req.user.userId]
      );

      return formatSpk(r.rows[0]);
    });

    return res.status(201).json(created);
  } catch (err) {
    return next(err);
  }
});

// PATCH /api/spk/:id/status
router.patch('/:id/status', verifyToken, async (req, res, next) => {
  try {
    const body = statusUpdateSchema.parse(req.body);
    const updated = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `UPDATE spk
         SET status = $1, updated_at = NOW()
         WHERE id = $2
         RETURNING id, spk_number AS "spkNumber", status, updated_at AS "updatedAt"`,
        [body.status, req.params.id]
      );
      if (r.rowCount === 0) return null;

      await client.query(
        'INSERT INTO spk_logs (spk_id, status, note, updated_by) VALUES ($1, $2, $3, $4)',
        [req.params.id, body.status, body.note || `Status diubah ke ${body.status}`, req.user.userId]
      );

      return r.rows[0];
    });

    if (!updated) return res.status(404).json({ message: 'SPK tidak ditemukan.' });
    return res.json(updated);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
