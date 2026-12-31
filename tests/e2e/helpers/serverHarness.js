const fs = require('fs');
const os = require('os');
const path = require('path');
const net = require('net');
const { spawn, execFileSync } = require('child_process');
const { createRequire } = require('module');

const SERVER_DIR = 'd:\\WEB\\pos\\server';
const SERVER_ENTRY = path.join(SERVER_DIR, 'index.js');
const BACKUPS_DIR = path.join(SERVER_DIR, 'backups');

const serverRequire = createRequire(path.join(SERVER_DIR, 'package.json'));
const sqlite3 = serverRequire('sqlite3');
const bcrypt = serverRequire('bcryptjs');

let sharedServerPromise = null;
let sharedServerInstance = null;

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      const port = addr && typeof addr === 'object' ? addr.port : 0;
      srv.close((err) => {
        if (err) return reject(err);
        resolve(port);
      });
    });
  });
}

function listExistingBackups() {
  if (!fs.existsSync(BACKUPS_DIR)) return new Set();
  try {
    const entries = fs.readdirSync(BACKUPS_DIR);
    return new Set(entries.filter((f) => /^backup_.*\.sqlite$/i.test(f)));
  } catch {
    return new Set();
  }
}

function cleanupNewBackups(preExistingSet) {
  if (!fs.existsSync(BACKUPS_DIR)) return;
  try {
    const entries = fs.readdirSync(BACKUPS_DIR);
    for (const file of entries) {
      if (/^backup_.*\.sqlite$/i.test(file) && !preExistingSet.has(file)) {
        const fullPath = path.join(BACKUPS_DIR, file);
        try {
          fs.rmSync(fullPath, { force: true, maxRetries: 3, retryDelay: 100 });
        } catch {
          // best-effort cleanup
        }
      }
    }
  } catch {
    // ignore
  }
}

function openSqlite(dbPath) {
  return new Promise((resolve, reject) => {
    const db = new sqlite3.Database(dbPath, (err) => {
      if (err) return reject(err);
      resolve(db);
    });
  });
}

function dbAll(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) return reject(err);
      resolve(rows || []);
    });
  });
}

function dbRun(db, sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}

function dbClose(db) {
  return new Promise((resolve) => {
    db.close(() => resolve());
  });
}

async function seedDefaultUsersIfMissing(dbPath) {
  const db = await openSqlite(dbPath);
  try {
    const existingRows = await dbAll(db, 'SELECT username FROM users');
    const existing = new Set(existingRows.map((r) => r.username));

    const defaults = [
      { id: 'u1', name: 'Admin Utama', username: 'admin', pass: 'admin123', role: 'admin' },
      { id: 'u2', name: 'Kasir Depan', username: 'kasir', pass: 'kasir123', role: 'kasir' },
      { id: 'u3', name: 'Desainer Pro', username: 'desainer', pass: 'desainer123', role: 'desainer' },
      { id: 'u4', name: 'Teknisi Servis', username: 'teknisi', pass: 'teknisi123', role: 'teknisi' },
    ];

    for (const u of defaults) {
      if (!existing.has(u.username)) {
        const hash = bcrypt.hashSync(u.pass, 10);
        await dbRun(
          db,
          'INSERT OR IGNORE INTO users (id, name, username, password, role, is_active) VALUES (?, ?, ?, ?, ?, 1)',
          [u.id, u.name, u.username, hash, u.role]
        );
      }
    }
  } finally {
    await dbClose(db);
  }
}

async function waitForHealth(baseUrl, child, getLogs, timeoutMs = 25000) {
  const startedAt = Date.now();
  let exitedEarly = false;
  let exitInfo = '';

  const onExit = (code, signal) => {
    exitedEarly = true;
    exitInfo = `code=${code}, signal=${signal}`;
  };
  child.once('exit', onExit);

  try {
    while (Date.now() - startedAt < timeoutMs) {
      if (exitedEarly) {
        const logs = getLogs();
        throw new Error(
          `Isolated server exited prematurely (${exitInfo}).\nSTDOUT:\n${logs.stdout}\nSTDERR:\n${logs.stderr}`
        );
      }
      try {
        const res = await fetch(`${baseUrl}/api/health/ping`);
        if (res.status === 200) {
          const data = await res.json();
          if (data && data.dbType === 'sqlite' && data.dbMode === 'standalone') {
            return data;
          }
          throw new Error(
            `Health check returned unexpected DB config: ${JSON.stringify(data)}`
          );
        }
      } catch (err) {
        if (err && err.message && err.message.startsWith('Health check returned unexpected')) {
          throw err;
        }
        // Connection refused / not ready yet -> retry
      }
      await new Promise((r) => setTimeout(r, 150));
    }
    const logs = getLogs();
    throw new Error(
      `Timed out waiting for ${baseUrl}/api/health/ping after ${timeoutMs}ms.\nSTDOUT:\n${logs.stdout}\nSTDERR:\n${logs.stderr}`
    );
  } finally {
    child.off('exit', onExit);
  }
}

async function terminateProcessTree(child) {
  if (!child || child.exitCode !== null) return;
  try {
    child.kill('SIGTERM');
  } catch {
    // ignore
  }

  const exited = await new Promise((resolve) => {
    if (child.exitCode !== null) return resolve(true);
    const timer = setTimeout(() => resolve(false), 2000);
    child.once('exit', () => {
      clearTimeout(timer);
      resolve(true);
    });
  });

  if (!exited && child.pid) {
    if (process.platform === 'win32') {
      try {
        execFileSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
          stdio: 'ignore',
        });
      } catch {
        // process may already have exited
      }
    } else {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
    }
    await new Promise((r) => setTimeout(r, 150));
  }
}

async function startIsolatedServer(options = {}) {
  const port = options.port || (await getFreePort());
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'pos-e2e-'));
  const dbPath = path.join(tmpDir, 'pos.sqlite');
  const configPath = path.join(tmpDir, 'db-config.json');

  fs.writeFileSync(
    configPath,
    JSON.stringify(
      {
        APP_MODE: 'standalone',
        DB_TYPE: 'sqlite',
        mode: 'sqlite',
      },
      null,
      2
    ),
    'utf8'
  );

  const preExistingBackups = listExistingBackups();

  let stdout = '';
  let stderr = '';

  const childEnv = {
    ...process.env,
    PORT: String(port),
    APP_MODE: 'standalone',
    DB_TYPE: 'sqlite',
    DB_CONFIG_PATH: configPath,
    SQLITE_PATH: dbPath,
    NODE_ENV: 'development',
    JWT_SECRET: 'e2e_test_jwt_secret_2026',
    LICENSE_KEY_SALT: 'e2e_test_salt_2026',
    SHOP_ID: '1',
    ...(options.env || {}),
  };

  const child = spawn(process.execPath, [SERVER_ENTRY], {
    cwd: SERVER_DIR,
    env: childEnv,
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  child.stdout.on('data', (chunk) => {
    stdout += chunk.toString();
    if (stdout.length > 50000) stdout = stdout.slice(-50000);
  });
  child.stderr.on('data', (chunk) => {
    stderr += chunk.toString();
    if (stderr.length > 50000) stderr = stderr.slice(-50000);
  });

  const baseUrl = `http://127.0.0.1:${port}`;
  const apiUrl = `${baseUrl}/api`;
  const getLogs = () => ({ stdout, stderr });

  let stopped = false;
  const stop = async () => {
    if (stopped) return;
    stopped = true;
    await terminateProcessTree(child);
    await new Promise((r) => setTimeout(r, 150));
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 120 });
    } catch {
      // best-effort temp cleanup
    }
    cleanupNewBackups(preExistingBackups);
  };

  try {
    const health = await waitForHealth(
      baseUrl,
      child,
      getLogs,
      options.startupTimeoutMs || 25000
    );

    if (options.seedUsersIfEmpty !== false) {
      await seedDefaultUsersIfMissing(dbPath);
    }

    return {
      baseUrl,
      apiUrl,
      dbPath,
      tmpDir,
      port,
      configPath,
      health,
      getLogs,
      stop,
    };
  } catch (err) {
    await stop();
    throw err;
  }
}

async function getSharedServer(options = {}) {
  if (sharedServerInstance) return sharedServerInstance;
  if (!sharedServerPromise) {
    sharedServerPromise = startIsolatedServer(options)
      .then((instance) => {
        sharedServerInstance = instance;
        return instance;
      })
      .catch((err) => {
        sharedServerPromise = null;
        throw err;
      });
  }
  return sharedServerPromise;
}

async function stopSharedServer() {
  const instance = sharedServerInstance;
  sharedServerInstance = null;
  sharedServerPromise = null;
  if (instance) {
    await instance.stop();
  }
}

process.on('exit', () => {
  if (sharedServerInstance && sharedServerInstance.tmpDir) {
    // Synchronous fallback only; async stopSharedServer should be called in afterAll
  }
});

module.exports = {
  SERVER_DIR,
  SERVER_ENTRY,
  startIsolatedServer,
  getSharedServer,
  stopSharedServer,
  openSqlite,
  dbAll,
  dbRun,
  dbClose,
};
