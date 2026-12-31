'use strict';

const express = require('express');
const router = express.Router();
const { withTenant } = require('../config/db');
const { verifyToken } = require('../middleware/auth');

async function buildDashboardData(client) {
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
    SELECT id, invoice_number AS "invoiceNumber", invoice_number AS "invoiceNo",
           customer_name AS "customerName", total, paid_amount AS "paidAmount",
           payment_status AS "paymentStatus", payment_method AS "paymentMethod",
           created_at AS "createdAt", created_at AS date
    FROM transactions
    ORDER BY created_at DESC
    LIMIT 5
  `);

  const recentSpk = await client.query(`
    SELECT id, spk_number AS "spkNumber", customer_name AS "customerName",
           product_name AS "productName", status, priority, deadline,
           total_amount AS "totalAmount", dp_amount AS "dpAmount"
    FROM spk
    WHERE status NOT IN ('picked_up', 'cancelled')
    ORDER BY created_at DESC
    LIMIT 5
  `);

  const revenueToday = Number(todayStats.rows[0].revenue_today || 0);
  const cashInToday = Number(todayStats.rows[0].cash_in_today || 0);
  const transactionsToday = todayStats.rows[0].transactions_today || 0;
  const activeSpk = spkActive.rows[0].active_spk || 0;
  const lowStockCount = lowStock.rows[0].low_stock_count || 0;
  const customersCount = totalCustomers.rows[0].total_customers || 0;

  return {
    dbEngine: 'postgres',
    revenueToday,
    cashInToday,
    transactionsToday,
    todayRevenue: revenueToday,
    todayTransactions: transactionsToday,
    activeSpk,
    lowStockCount,
    totalCustomers: customersCount,
    recentTransactions: recentTransactions.rows,
    recentSpk: recentSpk.rows,
  };
}

// GET /api/dashboard & GET /api/dashboard/stats
router.get(['/', '/stats'], verifyToken, async (req, res, next) => {
  try {
    const data = await withTenant(req.tenantSchema, buildDashboardData);
    return res.json(data);
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
