'use strict';

const express = require('express');
const cors = require('cors');
const { env } = require('./config/env');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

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
app.use('/api/super-admin', require('./routes/superAdmin'));

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
