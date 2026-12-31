'use strict';

const { Pool } = require('pg');
const { env } = require('./env');
const { assertValidSchemaName } = require('../db/schemaManager');

let poolInstance = null;

/**
 * Reuse a single small Pool across warm Vercel serverless invocations.
 */
function getPool() {
  if (!env.databaseUrl) {
    const err = new Error('DATABASE_URL belum dikonfigurasi pada server Vercel.');
    err.status = 503;
    throw err;
  }

  if (!poolInstance) {
    const needsSsl =
      env.databaseUrl.includes('neon.tech') ||
      env.databaseUrl.includes('sslmode=require') ||
      env.isProd;

    poolInstance = new Pool({
      connectionString: env.databaseUrl,
      ssl: needsSsl ? { rejectUnauthorized: false } : false,
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
  }

  return poolInstance;
}

/**
 * Run callback against the master (public) schema.
 */
async function withMaster(callback) {
  const pool = getPool();
  const client = await pool.connect();
  try {
    return await callback(client);
  } finally {
    client.release();
  }
}

/**
 * Run callback strictly isolated inside a tenant PostgreSQL schema.
 * Uses SET LOCAL inside a transaction so pooled connections (PgBouncer/Neon)
 * NEVER leak search_path state between shops.
 */
async function withTenant(schemaName, callback) {
  const safeSchema = assertValidSchemaName(schemaName);
  const pool = getPool();
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL search_path TO "${safeSchema}", public`);
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (_) {
      // Ignore rollback errors if connection already dropped
    }
    throw error;
  } finally {
    client.release();
  }
}

module.exports = {
  getPool,
  withMaster,
  withTenant,
};
