'use strict';

const jwt = require('jsonwebtoken');
const { env } = require('../config/env');
const { assertValidSchemaName } = require('../db/schemaManager');

function signTenantToken(payload) {
  const safeSchema = assertValidSchemaName(payload.schemaName);
  return jwt.sign(
    {
      userId: payload.userId,
      username: payload.username,
      name: payload.name,
      role: payload.role,
      shopId: payload.shopId,
      shopCode: payload.shopCode,
      shopName: payload.shopName,
      schemaName: safeSchema,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function signPlatformAdminToken(admin) {
  return jwt.sign(
    {
      adminId: admin.id,
      email: admin.email,
      name: admin.name,
      isPlatformAdmin: true,
    },
    env.jwtSecret,
    { expiresIn: '24h' }
  );
}

function extractBearer(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function verifyToken(req, res, next) {
  const token = extractBearer(req);
  if (!token) {
    return res.status(401).json({ message: 'Token autentikasi tidak ditemukan.' });
  }

  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    if (!decoded.schemaName || !decoded.shopId) {
      return res.status(403).json({ message: 'Token bukan token toko (tenant) yang valid.' });
    }
    assertValidSchemaName(decoded.schemaName);
    req.user = decoded;
    req.tenantSchema = decoded.schemaName;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Sesi habis atau token tidak valid.' });
  }
}

function requireRole(roles = []) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: 'Tidak terautentikasi.' });
    }
    if (roles.length === 0 || roles.includes(req.user.role) || req.user.role === 'owner') {
      return next();
    }
    return res.status(403).json({ message: 'Anda tidak memiliki akses untuk aksi ini.' });
  };
}

function verifyPlatformAdmin(req, res, next) {
  const token = extractBearer(req);
  if (!token) {
    return res.status(401).json({ message: 'Token super admin tidak ditemukan.' });
  }
  try {
    const decoded = jwt.verify(token, env.jwtSecret);
    if (!decoded.isPlatformAdmin) {
      return res.status(403).json({ message: 'Akses ditolak: khusus Super Admin.' });
    }
    req.admin = decoded;
    return next();
  } catch (err) {
    return res.status(401).json({ message: 'Token super admin tidak valid.' });
  }
}

module.exports = {
  signTenantToken,
  signPlatformAdminToken,
  verifyToken,
  requireRole,
  verifyPlatformAdmin,
};
