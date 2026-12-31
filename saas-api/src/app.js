'use strict';

const express = require('express');
const cors = require('cors');
const { env } = require('./config/env');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const superAdminRouter = require('./routes/superAdmin');
const {
  materialsRouter,
  machinesRouter,
  dpTasksRouter,
  serviceRouter,
  handoversRouter,
  financeRouter,
  suppliersRouter,
  purchasesRouter,
  employeesRouter,
  payrollRouter,
  pricingRouter,
  shiftsRouter,
  emptyListRouter,
} = require('./routes/posModules');

const app = express();

const corsOrigins =
  env.corsOrigin === '*'
    ? true
    : env.corsOrigin
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);

app.use(cors({ origin: corsOrigins, credentials: true }));
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

app.get('/', (_req, res) => {
  res.json({
    service: 'POS Percetakan SaaS API',
    architecture: 'Vercel Serverless + Neon PostgreSQL (schema-per-tenant)',
    health: '/api/health',
  });
});

app.use('/api/health', require('./routes/health'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/products', require('./routes/products'));
app.use('/api/customers', require('./routes/customers'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/spk', require('./routes/spk'));
app.use('/api/uploads', require('./routes/uploads'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/users', require('./routes/users'));
app.use('/api/reports', require('./routes/reports'));

// Extended POS Modules (schema-per-tenant isolated)
app.use('/api/materials', materialsRouter);
app.use('/api/machines', machinesRouter);
app.use('/api/dp-tasks', dpTasksRouter);
app.use('/api/dp_tasks', dpTasksRouter);
app.use('/api/service', serviceRouter);
app.use('/api/handovers', handoversRouter);
app.use('/api/finance', financeRouter);
app.use('/api/suppliers', suppliersRouter);
app.use('/api/purchases', purchasesRouter);
app.use('/api/employees', employeesRouter);
app.use('/api/payroll', payrollRouter);
app.use('/api/pricing', pricingRouter);
app.use('/api/shifts', shiftsRouter);
app.use('/api/designers', emptyListRouter);
app.use('/api/design-logs', emptyListRouter);
app.use('/api/offset-orders', emptyListRouter);
app.use('/api/qris', emptyListRouter);
app.use('/api/print', emptyListRouter);

// SuperAdmin (both /api/super-admin and /api/super-auth alias)
app.use('/api/super-admin', superAdminRouter);
app.use('/api/super-auth', superAdminRouter);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
