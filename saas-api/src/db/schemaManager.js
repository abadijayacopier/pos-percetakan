'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const SCHEMA_PATTERN = /^tenant_[a-z0-9_]{3,40}$/;

function sanitizeShopCode(input) {
  const cleaned = String(input || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30);

  if (cleaned.length < 3) {
    throw new Error('Kode toko minimal 3 karakter huruf atau angka.');
  }
  return cleaned;
}

function buildSchemaName(shopCode) {
  const slug = sanitizeShopCode(shopCode);
  const schemaName = `tenant_${slug}`;
  return assertValidSchemaName(schemaName);
}

function assertValidSchemaName(schemaName) {
  const value = String(schemaName || '').trim();
  if (!SCHEMA_PATTERN.test(value)) {
    const err = new Error(`Nama schema tenant tidak valid: "${value}"`);
    err.status = 400;
    throw err;
  }
  return value;
}

function loadSql(filename) {
  const sqlPath = path.join(__dirname, 'sql', filename);
  return fs.readFileSync(sqlPath, 'utf8');
}

function generateShopCode(name) {
  const base = String(name || 'toko')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 18) || 'toko';
  const suffix = crypto.randomBytes(2).toString('hex');
  return `${base}_${suffix}`;
}

/**
 * Ensures public master tables exist on Neon.
 */
async function ensureMasterSchema(client) {
  const masterSql = loadSql('master.sql');
  await client.query(masterSql);
}

/**
 * Provisions a fresh isolated PostgreSQL schema for a shop,
 * runs tenant_template.sql, and seeds default categories/settings.
 */
async function provisionTenantSchema(client, schemaName, { shopName, ownerUser }) {
  const safeSchema = assertValidSchemaName(schemaName);
  const tenantSql = loadSql('tenant_template.sql');

  await client.query(`CREATE SCHEMA IF NOT EXISTS "${safeSchema}"`);
  await client.query(`SET LOCAL search_path TO "${safeSchema}", public`);
  await client.query(tenantSql);

  // Default printing categories
  const defaultCategories = [
    ['cat-digital', 'Cetak Digital', '🖨️'],
    ['cat-offset', 'Cetak Offset', '📰'],
    ['cat-banner', 'Banner & Spanduk', '🚩'],
    ['cat-sticker', 'Stiker & Label', '🏷️'],
    ['cat-atk', 'ATK & Kertas', '📚'],
    ['cat-jasa', 'Jasa Desain & Finishing', '✂️'],
  ];

  for (const [id, name, emoji] of defaultCategories) {
    await client.query(
      `INSERT INTO categories (id, name, emoji)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO NOTHING`,
      [id, name, emoji]
    );
  }

  // Starter sample products for immediate onboarding usability
  const starterProducts = [
    ['FC-A4', 'Fotocopy A4 HVS', 'cat-digital', 150, 300, 9999, 100, 'lbr', '📄', true],
    ['PR-A3C', 'Print A3+ Art Paper 260g', 'cat-digital', 2500, 5000, 500, 50, 'lbr', '🖼️', false],
    ['BN-FLEXI', 'Cetak Banner Flexi 280g', 'cat-banner', 12000, 20000, 100, 10, 'm2', '🚩', true],
    ['ST-KRM', 'Stiker Chromo A3+', 'cat-sticker', 3000, 7000, 300, 30, 'lbr', '🏷️', false],
    ['DS-BASIC', 'Jasa Desain Standar', 'cat-jasa', 0, 25000, 9999, 0, 'jasa', '🎨', true],
  ];

  for (const row of starterProducts) {
    await client.query(
      `INSERT INTO products (code, name, category_id, buy_price, sell_price, stock, min_stock, unit, emoji, is_service)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       ON CONFLICT (code) DO NOTHING`,
      row
    );
  }

  // Shop settings
  await client.query(
    `INSERT INTO settings (key, value)
     VALUES ('shop_name', $1), ('currency', 'IDR'), ('receipt_footer', 'Terima kasih telah mencetak di toko kami!')
     ON CONFLICT (key) DO NOTHING`,
    [shopName || 'Toko Percetakan']
  );

  // Create owner account inside tenant schema
  let createdUser = null;
  if (ownerUser) {
    const res = await client.query(
      `INSERT INTO users (username, email, name, password_hash, role)
       VALUES ($1, $2, $3, $4, 'owner')
       ON CONFLICT (username) DO NOTHING
       RETURNING id, username, email, name, role`,
      [ownerUser.username, ownerUser.email, ownerUser.name, ownerUser.passwordHash]
    );
    createdUser = res.rows[0] || null;
  }

  return createdUser;
}

module.exports = {
  SCHEMA_PATTERN,
  sanitizeShopCode,
  buildSchemaName,
  assertValidSchemaName,
  generateShopCode,
  ensureMasterSchema,
  provisionTenantSchema,
};
