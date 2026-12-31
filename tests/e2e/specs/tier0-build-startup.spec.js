const { test, expect } = require('@playwright/test');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const {
  startIsolatedServer,
  openSqlite,
  dbAll,
  dbClose,
} = require('../helpers/serverHarness');
const { createApiClient } = require('../helpers/apiClient');

const CLIENT_DIR = 'd:\\WEB\\pos\\client';
const SERVER_DIR = 'd:\\WEB\\pos\\server';
const PROD_SQLITE_PATH = path.join(SERVER_DIR, 'database', 'pos.sqlite');

function collectJsFiles(dir, result = []) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.name === 'node_modules' || entry.name === '.git' || entry.name === 'backups' || entry.name === 'temp') {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      collectJsFiles(full, result);
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      result.push(full);
    }
  }
  return result;
}

test.describe('Tier 0 — Build, Startup & Unified DB Migration Verification', () => {
  test('client vite build succeeds cleanly into temporary outDir with PWA artifacts', async () => {
    const tmpOut = fs.mkdtempSync(path.join(os.tmpdir(), 'pos-vite-build-'));
    try {
      const viteBin = path.join(CLIENT_DIR, 'node_modules', 'vite', 'bin', 'vite.js');
      expect(fs.existsSync(viteBin)).toBeTruthy();

      execFileSync(
        process.execPath,
        [viteBin, 'build', '--outDir', tmpOut, '--emptyOutDir'],
        {
          cwd: CLIENT_DIR,
          stdio: 'pipe',
          timeout: 120_000,
        }
      );

      expect(fs.existsSync(path.join(tmpOut, 'index.html'))).toBeTruthy();
      expect(fs.existsSync(path.join(tmpOut, 'manifest.json'))).toBeTruthy();
      expect(fs.existsSync(path.join(tmpOut, 'sw.js'))).toBeTruthy();

      const indexHtml = fs.readFileSync(path.join(tmpOut, 'index.html'), 'utf8');
      expect(indexHtml.length).toBeGreaterThan(100);
      const manifest = JSON.parse(fs.readFileSync(path.join(tmpOut, 'manifest.json'), 'utf8'));
      expect(manifest.name || manifest.short_name).toBeTruthy();
    } finally {
      fs.rmSync(tmpOut, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
  });

  test('server JS syntax check (node -c) passes across all server .js files', async () => {
    const jsFiles = collectJsFiles(SERVER_DIR);
    expect(jsFiles.length).toBeGreaterThan(20);

    const errors = [];
    for (const filePath of jsFiles) {
      try {
        execFileSync(process.execPath, ['-c', filePath], { stdio: 'pipe' });
      } catch (err) {
        errors.push(`${filePath}: ${err.stderr ? err.stderr.toString() : err.message}`);
      }
    }
    expect(errors, `Syntax errors found:\n${errors.join('\n')}`).toEqual([]);
  });

  test('isolated server boots on ephemeral port with SQLite standalone health and leaves prod DB untouched', async () => {
    const hadProdDb = fs.existsSync(PROD_SQLITE_PATH);
    const beforeStat = hadProdDb ? fs.statSync(PROD_SQLITE_PATH) : null;

    const srv = await startIsolatedServer();
    try {
      const api = createApiClient(srv.baseUrl);
      const ping = await api.health.ping();
      expect(ping.status).toBe(200);
      expect(ping.data).toMatchObject({
        status: 'ok',
        dbType: 'sqlite',
        dbMode: 'standalone',
      });

      const root = await api.health.root();
      expect(root.status).toBe(200);
      expect(root.data && root.data.message).toBeTruthy();

      if (hadProdDb) {
        const afterStat = fs.statSync(PROD_SQLITE_PATH);
        expect(afterStat.mtimeMs).toBe(beforeStat.mtimeMs);
        expect(afterStat.size).toBe(beforeStat.size);
      } else {
        expect(fs.existsSync(PROD_SQLITE_PATH)).toBe(false);
      }
    } finally {
      await srv.stop();
    }
  });

  test('fresh SQLite migration (without harness seeding) creates all unified tables and seeds default admin/kasir users', async () => {
    const srv = await startIsolatedServer({ seedUsersIfEmpty: false });
    try {
      const db = await openSqlite(srv.dbPath);
      let tableNames = [];
      try {
        const rows = await dbAll(
          db,
          "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'"
        );
        tableNames = rows.map((r) => r.name);
      } finally {
        await dbClose(db);
      }

      const requiredTables = [
        'users',
        'products',
        'categories',
        'stock_movements',
        'materials',
        'handovers',
        'tiered_pricing_rules',
        'pricing_logs',
        'spk',
        'spk_logs',
        'spk_handovers',
        'spk_payments',
        'cashier_shifts',
        'transactions',
        'transaction_details',
        'cash_flow',
        'dp_tasks',
        'service_orders',
        'employees',
        'salaries',
      ];

      const missing = requiredTables.filter((t) => !tableNames.includes(t));
      expect(missing, `Missing unified schema tables: ${missing.join(', ')}`).toEqual([]);

      const api = createApiClient(srv.baseUrl);
      const adminLogin = await api.login('admin', 'admin123');
      expect(adminLogin.status).toBe(200);
      expect(adminLogin.token).toBeTruthy();
      expect(adminLogin.user && adminLogin.user.role).toBe('admin');

      const kasirLogin = await api.login('kasir', 'kasir123');
      expect(kasirLogin.status).toBe(200);
      expect(kasirLogin.token).toBeTruthy();
      expect(kasirLogin.user && kasirLogin.user.role).toBe('kasir');
    } finally {
      await srv.stop();
    }
  });

  test('authenticated db-status, public auth/info, and settings/public succeed in standalone mode without shopId', async () => {
    const srv = await startIsolatedServer();
    try {
      const api = createApiClient(srv.baseUrl);
      const admin = await api.loginAsAdmin();
      expect(admin.status).toBe(200);
      expect(admin.token).toBeTruthy();

      const dbStatus = await api.health.dbStatus(admin.token);
      expect(dbStatus.status).toBe(200);
      expect(dbStatus.data && dbStatus.data.connected).toBe(true);

      const authInfo = await api.auth.info();
      expect(authInfo.status).toBe(200);
      expect(authInfo.data).toMatchObject({
        mode: 'standalone',
        isSaaS: false,
      });

      const pubSettings = await api.settings.getPublic();
      expect(pubSettings.status).toBe(200);
      expect(Array.isArray(pubSettings.data)).toBe(true);
    } finally {
      await srv.stop();
    }
  });
});
