'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  sanitizeShopCode,
  buildSchemaName,
  assertValidSchemaName,
  generateShopCode,
} = require('../src/db/schemaManager');

test('sanitizeShopCode cleans spaces and special characters', () => {
  assert.equal(sanitizeShopCode('Abadi Jaya Percetakan!'), 'abadi_jaya_percetakan');
  assert.equal(sanitizeShopCode('  TOKO-123  '), 'toko_123');
});

test('sanitizeShopCode rejects very short inputs', () => {
  assert.throws(() => sanitizeShopCode('ab'), /minimal 3 karakter/);
});

test('buildSchemaName prefixes tenant_ safely', () => {
  assert.equal(buildSchemaName('Karya Grafika'), 'tenant_karya_grafika');
});

test('assertValidSchemaName blocks SQL injection attempts', () => {
  assert.equal(assertValidSchemaName('tenant_toko_1'), 'tenant_toko_1');
  assert.throws(() => assertValidSchemaName('public'));
  assert.throws(() => assertValidSchemaName('tenant_a; DROP TABLE shops;--'));
  assert.throws(() => assertValidSchemaName('tenant_UPPERCASE'));
});

test('generateShopCode produces valid schema-compatible code', () => {
  const code = generateShopCode('Percetakan Bintang Baru');
  const schema = buildSchemaName(code);
  assert.match(schema, /^tenant_[a-z0-9_]{3,40}$/);
});
