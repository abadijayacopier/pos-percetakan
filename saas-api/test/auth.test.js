'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { signTenantToken, verifyToken } = require('../src/middleware/auth');

function makeRes() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
}

test('signTenantToken and verifyToken preserve isolated tenant schema', () => {
  const token = signTenantToken({
    userId: 'user-1',
    username: 'admin',
    name: 'Admin Toko',
    role: 'owner',
    shopId: 'shop-1',
    shopCode: 'toko_abadi',
    shopName: 'Abadi Jaya',
    schemaName: 'tenant_toko_abadi',
  });

  const req = { headers: { authorization: `Bearer ${token}` } };
  const res = makeRes();
  let nextCalled = false;

  verifyToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.tenantSchema, 'tenant_toko_abadi');
  assert.equal(req.user.shopCode, 'toko_abadi');
});

test('verifyToken rejects missing bearer token', () => {
  const req = { headers: {} };
  const res = makeRes();
  let nextCalled = false;

  verifyToken(req, res, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 401);
});

test('signTenantToken refuses unsafe schema name', () => {
  assert.throws(() =>
    signTenantToken({
      userId: 'user-1',
      username: 'admin',
      name: 'Evil',
      role: 'owner',
      shopId: 'shop-1',
      shopCode: 'evil',
      shopName: 'Evil',
      schemaName: 'public"; DROP SCHEMA public;--',
    })
  );
});
