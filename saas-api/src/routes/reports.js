'use strict';

const express = require('express');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken } = require('../middleware/auth');

// GET /api/reports/sales-summary
router.get('/sales-summary', verifyToken, async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const data = await withTenant(req.tenantSchema, async (client) => {
      const params = [];
      let where = 'WHERE 1=1';
      if (startDate) {
        params.push(startDate);
        where += ` AND DATE(created_at AT TIME ZONE 'Asia/Jakarta') >= $${params.length}`;
      }
      if (endDate) {
        params.push(endDate);
        where += ` AND DATE(created_at AT TIME ZONE 'Asia/Jakarta') <= $${params.length}`;
      }
      const summary = await client.query(
        `SELECT COUNT(*)::int AS "totalTransactions",
                COALESCE(SUM(total), 0)::numeric AS "totalRevenue",
                COALESCE(SUM(paid_amount), 0)::numeric AS "totalPaid",
                COALESCE(SUM(remaining_amount), 0)::numeric AS "totalRemaining"
         FROM transactions ${where}`,
        params
      );
      const byMethod = await client.query(
        `SELECT payment_method AS method, COUNT(*)::int AS count, COALESCE(SUM(total), 0)::numeric AS total
         FROM transactions ${where}
         GROUP BY payment_method`,
        params
      );
      const row = summary.rows[0];
      return {
        totalTransactions: row.totalTransactions,
        totalRevenue: Number(row.totalRevenue),
        totalPaid: Number(row.totalPaid),
        totalRemaining: Number(row.totalRemaining),
        byMethod: byMethod.rows.map((m) => ({ ...m, total: Number(m.total) })),
      };
    });
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

// GET /api/reports/profit-loss
router.get('/profit-loss', verifyToken, async (req, res, next) => {
  try {
    const { startDate, endDate } = req.query;
    const data = await withTenant(req.tenantSchema, async (client) => {
      const params = [];
      let whereTx = 'WHERE 1=1';
      let whereCf = 'WHERE 1=1';
      if (startDate) {
        params.push(startDate);
        whereTx += ` AND DATE(t.created_at AT TIME ZONE 'Asia/Jakarta') >= $${params.length}`;
        whereCf += ` AND DATE(date AT TIME ZONE 'Asia/Jakarta') >= $${params.length}`;
      }
      if (endDate) {
        params.push(endDate);
        whereTx += ` AND DATE(t.created_at AT TIME ZONE 'Asia/Jakarta') <= $${params.length}`;
        whereCf += ` AND DATE(date AT TIME ZONE 'Asia/Jakarta') <= $${params.length}`;
      }
      const revRes = await client.query(
        `SELECT COALESCE(SUM(t.total), 0)::numeric AS revenue FROM transactions t ${whereTx}`,
        params
      );
      const cogsRes = await client.query(
        `SELECT COALESCE(SUM(ti.qty * COALESCE(p.buy_price, 0)), 0)::numeric AS cogs
         FROM transaction_items ti
         JOIN transactions t ON t.id = ti.transaction_id
         LEFT JOIN products p ON p.id = ti.product_id
         ${whereTx}`,
        params
      );
      let expenses = 0;
      try {
        const expRes = await client.query(
          `SELECT COALESCE(SUM(amount), 0)::numeric AS expenses FROM cash_flow ${whereCf} AND type = 'out'`,
          params
        );
        expenses = Number(expRes.rows[0]?.expenses || 0);
      } catch {
        expenses = 0;
      }
      const revenue = Number(revRes.rows[0]?.revenue || 0);
      const cogs = Number(cogsRes.rows[0]?.cogs || 0);
      const grossProfit = revenue - cogs;
      const netProfit = grossProfit - expenses;
      return { revenue, cogs, grossProfit, operatingExpenses: expenses, netProfit };
    });
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

// GET /api/reports/stock-summary & /api/reports/products
router.get(['/stock-summary', '/products'], verifyToken, async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(
        `SELECT id, code, name, stock, min_stock AS "minStock", buy_price AS "buyPrice", sell_price AS "sellPrice", unit
         FROM products ORDER BY name ASC`
      );
      return r.rows.map((p) => ({
        ...p,
        stock: Number(p.stock),
        minStock: Number(p.minStock),
        buyPrice: Number(p.buyPrice),
        sellPrice: Number(p.sellPrice),
        valuation: Number(p.stock) * Number(p.buyPrice),
      }));
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

// GET /api/reports/stock-movements
router.get('/stock-movements', verifyToken, async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS stock_movements (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          item_type VARCHAR(20) NOT NULL DEFAULT 'product',
          item_id UUID,
          item_name VARCHAR(150),
          qty_change NUMERIC(14, 2) NOT NULL DEFAULT 0,
          type VARCHAR(30) NOT NULL DEFAULT 'adjustment',
          note TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      const r = await client.query(
        'SELECT id, item_type AS "itemType", item_id AS "itemId", item_name AS "itemName", qty_change AS "qtyChange", type, note, created_at AS "createdAt" FROM stock_movements ORDER BY created_at DESC LIMIT 200'
      );
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

// GET /api/reports/customers
router.get('/customers', verifyToken, async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query(`
        SELECT c.id, c.name, c.phone, c.company,
               COUNT(t.id)::int AS "transactionCount",
               COALESCE(SUM(t.total), 0)::numeric AS "totalSpend"
        FROM customers c
        LEFT JOIN transactions t ON t.customer_id = c.id
        GROUP BY c.id
        ORDER BY "totalSpend" DESC
      `);
      return r.rows.map((row) => ({ ...row, totalSpend: Number(row.totalSpend) }));
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

// GET /api/reports/tax & /api/reports/payroll
router.get('/tax', verifyToken, async (req, res, next) => {
  try {
    const data = await withTenant(req.tenantSchema, async (client) => {
      const r = await client.query('SELECT COALESCE(SUM(tax), 0)::numeric AS "totalTax", COALESCE(SUM(total), 0)::numeric AS "totalSales" FROM transactions');
      return { totalTax: Number(r.rows[0].totalTax), totalSales: Number(r.rows[0].totalSales) };
    });
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

router.get('/payroll', verifyToken, async (req, res, next) => {
  try {
    const rows = await withTenant(req.tenantSchema, async (client) => {
      await client.query(`
        CREATE TABLE IF NOT EXISTS salaries (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          employee_id UUID,
          employee_name VARCHAR(120),
          period VARCHAR(20) NOT NULL,
          base_salary NUMERIC(14, 2) NOT NULL DEFAULT 0,
          allowance NUMERIC(14, 2) NOT NULL DEFAULT 0,
          bonus NUMERIC(14, 2) NOT NULL DEFAULT 0,
          deduction NUMERIC(14, 2) NOT NULL DEFAULT 0,
          total_salary NUMERIC(14, 2) NOT NULL DEFAULT 0,
          status VARCHAR(20) NOT NULL DEFAULT 'draft',
          paid_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);
      const r = await client.query('SELECT * FROM salaries ORDER BY created_at DESC');
      return r.rows;
    });
    return res.json(rows);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
