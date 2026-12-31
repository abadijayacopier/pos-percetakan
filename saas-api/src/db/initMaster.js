'use strict';

const bcrypt = require('bcryptjs');
const { assertRequiredConfig } = require('../config/env');
const { withMaster } = require('../config/db');
const { ensureMasterSchema } = require('./schemaManager');

async function main() {
  assertRequiredConfig();

  await withMaster(async (client) => {
    await ensureMasterSchema(client);
    console.log('✅ Master schema (public.shops, super_admins, subscription_payments) siap di Neon!');

    const adminEmail = process.env.SUPER_ADMIN_EMAIL;
    const adminPassword = process.env.SUPER_ADMIN_PASSWORD;

    if (adminEmail && adminPassword) {
      const hash = await bcrypt.hash(adminPassword, 10);
      await client.query(
        `INSERT INTO public.super_admins (email, name, password_hash)
         VALUES ($1, $2, $3)
         ON CONFLICT (email) DO NOTHING`,
        [adminEmail.toLowerCase(), 'Platform Owner', hash]
      );
      console.log(`✅ Super Admin siap: ${adminEmail.toLowerCase()}`);
    }
  });

  process.exit(0);
}

main().catch((err) => {
  console.error('❌ Gagal inisialisasi master schema:', err.message);
  process.exit(1);
});
