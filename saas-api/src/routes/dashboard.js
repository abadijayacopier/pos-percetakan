'use strict';

const express = require('express');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken } = require('../middleware/auth');

// GET /api/dashboard
router.get('/', verifyToken, async (req, res, next) => {
  try {
    const data = await withTenant(req.tenantSchema, async (client) => {
      const todayStats = await client.query(`
        SELECT
          COALESCE(SUM(total), 0)::numeric AS revenue_today,
          COALESCE(SUM(paid_amount), 0)::numeric AS cash_in_today,
          COUNT(*)::int AS transactions_today
        FROM transactions
        WHERE DATE(created_at AT TIME ZONE 'Asia/Jakarta') = DATE(NOW() AT TIME ZONE 'Asia/Jakarta')
      `);

      const spkActive = await client.query(`
        SELECT COUNT(*)::int AS active_spk
        FROM spk
        WHERE status NOT IN ('picked_up', 'cancelled')
      `);

      const lowStock = await client.query(`
        SELECT COUNT(*)::int AS low_stock_count
        FROM products
        WHERE is_service = FALSE AND stock <= min_stock
      `);

      const totalCustomers = await client.query(`
        SELECT COUNT(*)::int AS total_customers FROM customers
      `);

      const recentTransactions = await client.query(`
        SELECT id, invoice_number, customer_name, total, paid_amount, payment_status, payment_method, created_at
        FROM transactions
        ORDER BY created_at DESC
        LIMIT 5
      `);

      const recentSpk = await client.query(`
        SELECT id, spk_number, customer_name, product_name, status, priority, deadline, total_amount, dp_amount
        FROM spk
        WHERE status NOT IN ('picked_up', 'cancelled')
        ORDER BY created_at DESC
        LIMIT 5
      `);

      return {
        revenueToday: Number(todayStats.rows[0].revenue_today || 0),
        cashInToday: Number(todayStats.rows[0].cash_in_today || 0),
        transactionsToday: todayStats.rows[0].transactions_today || 0,
        activeSpk: spkActive.rows[0].active_spk || 0,
        lowStockCount: lowStock.rows[0].low_stock_count || 0,
        totalCustomers: totalCustomers.rows[0].total_customers || 0,
        recentTransactions: recentTransactions.rows,
        recentSpk: recentSpk.rows,
      };
    });

    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
