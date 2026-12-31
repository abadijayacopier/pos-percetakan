const mysql = require('mysql2/promise');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const { AsyncLocalStorage } = require('node:async_hooks');
const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '../.env') });

// Path Resolution for Electron / EXE / Dev
const isExe = Boolean(process.pkg);
const basePath = isExe ? path.dirname(process.execPath) : path.join(__dirname, '..');
const isTestEnv = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

// Config path: in test env, ignore default db-config.json unless DB_CONFIG_PATH is explicitly provided
const defaultConfigPath = fs.existsSync(path.join(basePath, 'database', 'db-config.json'))
    ? path.join(basePath, 'database', 'db-config.json')
    : path.join(__dirname, '..', 'database', 'db-config.json');

const configPath = process.env.DB_CONFIG_PATH
    ? process.env.DB_CONFIG_PATH
    : (isTestEnv ? null : defaultConfigPath);

let externalConfig = {};

if (configPath) {
    try {
        if (fs.existsSync(configPath)) {
            externalConfig = JSON.parse(fs.readFileSync(configPath, 'utf8'));
            if (!isTestEnv) {
                console.log('📦 DB config loaded from:', configPath, '→ mode:', externalConfig.DB_TYPE || externalConfig.mode || 'auto');
            }
        }
    } catch (e) {
        console.warn('⚠️ db-config.json invalid or missing, using .env defaults.');
    }
}

const dbConfig = {
    host: externalConfig.DB_HOST || (externalConfig.mysql && externalConfig.mysql.host) || process.env.DB_HOST || '127.0.0.1',
    port: Number(externalConfig.DB_PORT || (externalConfig.mysql && externalConfig.mysql.port) || process.env.DB_PORT || 3306),
    user: externalConfig.DB_USER || (externalConfig.mysql && externalConfig.mysql.user) || process.env.DB_USER || 'root',
    password: externalConfig.DB_PASS || (externalConfig.mysql && externalConfig.mysql.password) || process.env.DB_PASS || '',
    multipleStatements: true,
    charset: 'utf8mb4'
};

// Mode & Dialect Logic: test env vars take precedence in test runs; externalConfig takes precedence otherwise
let currentMode = (isTestEnv ? process.env.APP_MODE : null)
    || externalConfig.APP_MODE
    || (externalConfig.mode === 'saas' ? 'saas' : undefined)
    || process.env.APP_MODE
    || 'standalone';

const externalDialect = externalConfig.DB_TYPE
    || (externalConfig.mode === 'sqlite' || externalConfig.mode === 'mysql' ? externalConfig.mode : undefined);

let currentDbType = (isTestEnv ? process.env.DB_TYPE : null)
    || externalDialect
    || process.env.DB_TYPE
    || (currentMode === 'saas' ? 'mysql' : 'sqlite');

const getConfigState = () => ({
    mode: currentMode,
    dialect: currentDbType
});

const configureDatabase = ({ mode, dialect } = {}) => {
    if (mode) currentMode = mode;
    if (dialect) currentDbType = dialect;
    return getConfigState();
};

const attachAllShim = (pool) => {
    if (!pool) return pool;
    if (typeof pool.all !== 'function') {
        pool.all = async (sql, params) => {
            const [rows] = await pool.query(sql, params);
            return rows;
        };
    }
    return pool;
};

const sqliteContextStorage = new AsyncLocalStorage();

const createSqliteContext = (sqlitePath = null) => ({
    sqliteDb: null,
    activeSqlitePath: null,
    txMutex: Promise.resolve(),
    initPromise: null,
    initTargetPath: null,
    sqlitePath: sqlitePath ? path.resolve(sqlitePath) : null
});

const defaultSqliteContext = createSqliteContext(null);

const getSqliteContext = () => sqliteContextStorage.getStore() || defaultSqliteContext;

const runWithSqliteContext = (ctx, fn) => sqliteContextStorage.run(ctx, fn);

const getActiveSqlitePath = () => {
    const ctx = getSqliteContext();
    if (ctx.sqlitePath) return ctx.sqlitePath;
    if (ctx.activeSqlitePath) return ctx.activeSqlitePath;
    return path.resolve(process.env.SQLITE_PATH || path.join(basePath, 'database', 'pos.sqlite'));
};

const acquireTxLock = (ctx) => {
    const targetCtx = ctx || getSqliteContext();
    let releaseLock;
    const nextLock = new Promise((resolve) => {
        releaseLock = resolve;
    });
    const prev = targetCtx.txMutex;
    targetCtx.txMutex = targetCtx.txMutex.then(() => nextLock, () => nextLock);
    return prev.then(() => releaseLock);
};

const stripLeadingSqlComments = (sqlText) => {
    let s = String(sqlText || '').trimStart();
    while (s.startsWith('--') || s.startsWith('/*')) {
        if (s.startsWith('--')) {
            const nl = s.indexOf('\n');
            s = nl === -1 ? '' : s.slice(nl + 1).trimStart();
        } else {
            const end = s.indexOf('*/');
            s = end === -1 ? '' : s.slice(end + 2).trimStart();
        }
    }
    return s;
};

const closeSqliteContextHandle = async (ctx) => {
    if (ctx.sqliteDb) {
        const closing = ctx.sqliteDb;
        ctx.sqliteDb = null;
        ctx.activeSqlitePath = null;
        ctx.txMutex = Promise.resolve();
        try {
            await closing.close();
        } catch (e) {
            // Ignore close errors if already closed
        }
    }
};

const closeSqlite = async () => {
    const ctx = getSqliteContext();
    if (ctx.initPromise) {
        try {
            await ctx.initPromise;
        } catch (_) {
            // Ignore init failure during close
        }
    }
    await closeSqliteContextHandle(ctx);
};

/**
 * Initialize SQLite connection (for Standalone/Offline mode)
 */
const initSqlite = async () => {
    const ctx = getSqliteContext();
    const dbPath = ctx.sqlitePath || process.env.SQLITE_PATH || path.join(basePath, 'database', 'pos.sqlite');
    const resolvedPath = path.resolve(dbPath);

    if (ctx.sqliteDb && ctx.activeSqlitePath === resolvedPath) {
        return ctx.sqliteDb;
    }

    if (ctx.initPromise && ctx.initTargetPath === resolvedPath) {
        return ctx.initPromise;
    }

    const doInit = async () => {
        if (ctx.sqliteDb && ctx.activeSqlitePath === resolvedPath) {
            return ctx.sqliteDb;
        }

        if (ctx.sqliteDb && ctx.activeSqlitePath !== resolvedPath) {
            await closeSqliteContextHandle(ctx);
        }

        // Ensure database folder exists
        const dbDir = path.dirname(resolvedPath);
        if (!fs.existsSync(dbDir)) {
            fs.mkdirSync(dbDir, { recursive: true });
        }

        const openedDb = await open({
            filename: resolvedPath,
            driver: sqlite3.Database
        });

        await openedDb.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
        const inTest = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);
        if (!inTest) {
            await openedDb.exec('PRAGMA journal_mode = WAL;');
        }

        // Add MySQL-compatible query shim
        openedDb.query = async (sql, params) => {
            try {
                const cleaned = stripLeadingSqlComments(sql).toLowerCase();
                const isReadQuery = /^(select|show|describe|pragma|with|explain)\b/.test(cleaned)
                    || /\breturning\b/i.test(cleaned);

                if (isReadQuery) {
                    const rows = params !== undefined
                        ? await openedDb.all(sql, params)
                        : await openedDb.all(sql);
                    return [rows, []];
                }

                const result = params !== undefined
                    ? await openedDb.run(sql, params)
                    : await openedDb.run(sql);
                // mysql2 returns [ResultSetHeader, fields] for DML
                return [{
                    affectedRows: result.changes,
                    insertId: result.lastID,
                    warningStatus: 0
                }, []];
            } catch (error) {
                console.error('SQLite Query Error:', error.message, 'SQL:', sql);
                throw error;
            }
        };

        // Add MySQL-compatible getConnection shim with async transaction serialization
        openedDb.getConnection = async () => {
            let releaseTx = null;
            let inTransaction = false;

            return {
                query: openedDb.query,
                all: (...args) => openedDb.all(...args),
                get: (...args) => openedDb.get(...args),
                run: (...args) => openedDb.run(...args),
                exec: (...args) => openedDb.exec(...args),
                beginTransaction: async () => {
                    if (inTransaction) return;
                    releaseTx = await acquireTxLock(ctx);
                    inTransaction = true;
                    try {
                        await openedDb.run('BEGIN TRANSACTION');
                    } catch (err) {
                        inTransaction = false;
                        const rel = releaseTx;
                        releaseTx = null;
                        if (rel) rel();
                        throw err;
                    }
                },
                commit: async () => {
                    if (!inTransaction) return;
                    try {
                        await openedDb.run('COMMIT');
                    } finally {
                        inTransaction = false;
                        const rel = releaseTx;
                        releaseTx = null;
                        if (rel) rel();
                    }
                },
                rollback: async () => {
                    if (!inTransaction) return;
                    try {
                        await openedDb.run('ROLLBACK');
                    } catch (err) {
                        if (!/no transaction is active/i.test(err.message)) {
                            throw err;
                        }
                    } finally {
                        inTransaction = false;
                        const rel = releaseTx;
                        releaseTx = null;
                        if (rel) rel();
                    }
                },
                release: () => {
                    if (inTransaction) {
                        inTransaction = false;
                        const rel = releaseTx;
                        releaseTx = null;
                        openedDb.run('ROLLBACK')
                            .catch(() => {})
                            .finally(() => { if (rel) rel(); });
                        return;
                    }
                    if (releaseTx) {
                        const rel = releaseTx;
                        releaseTx = null;
                        rel();
                    }
                }
            };
        };

        ctx.sqliteDb = openedDb;
        ctx.activeSqlitePath = resolvedPath;
        return ctx.sqliteDb;
    };

    ctx.initTargetPath = resolvedPath;
    ctx.initPromise = doInit().finally(() => {
        if (ctx.initTargetPath === resolvedPath) {
            ctx.initPromise = null;
            ctx.initTargetPath = null;
        }
    });
    return ctx.initPromise;
};

// 1. Master Pool (Fixed connection to index DB in SaaS mode)
const masterPool = currentMode === 'saas'
    ? attachAllShim(mysql.createPool({
        ...dbConfig,
        database: process.env.MASTER_DB_NAME || 'pos_system_master'
    }))
    : null;

// 2. Standalone Pool (MySQL fallback for Offline mode if chosen by user)
const standalonePool = currentMode === 'standalone' && currentDbType !== 'sqlite'
    ? attachAllShim(mysql.createPool({
        ...dbConfig,
        database: externalConfig.DB_NAME || (externalConfig.mysql && externalConfig.mysql.database) || process.env.DB_NAME || 'pos_abadi'
    }))
    : null;

// 3. Tenant Pools Cache (SaaS Mode only)
const tenantPools = new Map();

/**
 * Get the appropriate database pool/connection
 */
const getActivePool = async (req) => {
    if (currentMode === 'standalone') {
        if (currentDbType === 'sqlite') {
            return await initSqlite();
        }
        return standalonePool;
    }
    return (req && req.db) || masterPool;
};

/**
 * Get or create a MySQL pool for a specific tenant (SaaS Mode)
 */
const getTenantPool = (dbName) => {
    if (tenantPools.has(dbName)) return tenantPools.get(dbName);
    const pool = attachAllShim(mysql.createPool({ ...dbConfig, database: dbName }));
    tenantPools.set(dbName, pool);
    return pool;
};

const closeDatabase = async () => {
    await closeSqlite();
    await closeSqliteContextHandle(defaultSqliteContext);
    if (masterPool) {
        try { await masterPool.end(); } catch (_) {}
    }
    if (standalonePool) {
        try { await standalonePool.end(); } catch (_) {}
    }
    for (const [, pool] of tenantPools.entries()) {
        try { await pool.end(); } catch (_) {}
    }
    tenantPools.clear();
};

/**
 * Convenience wrapper delegating to active DB pool
 */
const db = {
    query: async (sql, params) => {
        const pool = await getActivePool();
        return pool.query(sql, params);
    },
    all: async (sql, params) => {
        const pool = await getActivePool();
        if (typeof pool.all === 'function') {
            return pool.all(sql, params);
        }
        const [rows] = await pool.query(sql, params);
        return rows;
    },
    getConnection: async () => {
        const pool = await getActivePool();
        return pool.getConnection();
    }
};

/**
 * Helper to ensure MySQL database exists before attempting migration
 */
const ensureMySQLDatabaseExists = async () => {
    try {
        const connection = await mysql.createConnection({
            host: dbConfig.host,
            port: dbConfig.port,
            user: dbConfig.user,
            password: dbConfig.password
        });
        const dbName = externalConfig.DB_NAME || (externalConfig.mysql && externalConfig.mysql.database) || process.env.DB_NAME || 'pos_abadi';
        await connection.query(`CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
        await connection.end();
        return true;
    } catch (e) {
        console.error('❌ Failed to auto-create MySQL database:', e.message);
        return false;
    }
};

const testConnection = async (poolOrDb) => {
    try {
        if (currentDbType === 'sqlite') {
            const sqlite = await initSqlite();
            await sqlite.get('SELECT 1');
            return true;
        }

        const target = poolOrDb || (currentMode === 'standalone' ? standalonePool : masterPool);
        if (!target) {
            console.error('❌ Database Connection Error: No active pool found for current mode.');
            return false;
        }

        const connection = await target.getConnection();
        connection.release();
        return true;
    } catch (error) {
        console.error('❌ Database Connection Error:', error.message);
        return false;
    }
};

// --- Cross-Dialect SQL Helpers ---
const sqlCastSigned = (expr, dialect = currentDbType) => (
    dialect === 'sqlite' ? `CAST(${expr} AS INTEGER)` : `CAST(${expr} AS SIGNED)`
);

const sqlCastUnsigned = (expr, dialect = currentDbType) => (
    dialect === 'sqlite' ? `CAST(${expr} AS INTEGER)` : `CAST(${expr} AS UNSIGNED)`
);

const sqlCastDecimal = (expr, precision = 20, scale = 2, dialect = currentDbType) => {
    if (dialect === 'sqlite') {
        return `CAST(${expr} AS REAL)`;
    }
    const pValid = typeof precision === 'number' || (typeof precision === 'string' && precision.trim() !== '');
    const pNum = pValid ? Number(precision) : NaN;
    const safePrecision = Number.isFinite(pNum) && pNum > 0 ? Math.trunc(pNum) : 20;

    const sValid = typeof scale === 'number' || (typeof scale === 'string' && scale.trim() !== '');
    const sNum = sValid ? Number(scale) : NaN;
    const safeScale = Number.isFinite(sNum) && sNum >= 0 ? Math.trunc(sNum) : 2;

    return `CAST(${expr} AS DECIMAL(${safePrecision},${safeScale}))`;
};

const sqlGreatestZero = (expr, dialect = currentDbType) => (
    dialect === 'sqlite' ? `MAX(0, ${expr})` : `GREATEST(0, ${expr})`
);

const sqlDaysAgo = (days, dialect = currentDbType) => {
    const n = Math.max(0, parseInt(days, 10) || 0);
    return dialect === 'sqlite'
        ? `date('now', '-${n} days')`
        : `DATE_SUB(CURDATE(), INTERVAL ${n} DAY)`;
};

const sqlCurrentDate = (dialect = currentDbType) => (
    dialect === 'sqlite' ? 'CURRENT_DATE' : 'CURDATE()'
);

const sqlCurrentTimestamp = () => 'CURRENT_TIMESTAMP';

const sqlInPlaceholders = (arr) => {
    if (!Array.isArray(arr) || arr.length === 0) {
        throw new Error('sqlInPlaceholders requires a non-empty array');
    }
    return arr.map(() => '?').join(', ');
};

const buildBulkInsert = (table, columns, rows) => {
    if (!Array.isArray(columns) || columns.length === 0) {
        throw new Error('buildBulkInsert requires at least one column');
    }
    if (!Array.isArray(rows) || rows.length === 0) {
        throw new Error('buildBulkInsert requires at least one row');
    }
    const rowPlaceholder = `(${columns.map(() => '?').join(', ')})`;
    const sql = `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${rows.map(() => rowPlaceholder).join(', ')}`;
    const params = [];
    for (const row of rows) {
        if (!Array.isArray(row) || row.length !== columns.length) {
            throw new Error('Each row in buildBulkInsert must match columns length');
        }
        params.push(...row);
    }
    return { sql, params };
};

const buildUpsert = (table, columns, keyCol, updateCols, dialect = currentDbType) => {
    if (!Array.isArray(columns) || columns.length === 0) {
        throw new Error('buildUpsert requires at least one column');
    }
    const placeholders = columns.map(() => '?').join(', ');
    const targetCols = Array.isArray(updateCols) && updateCols.length > 0
        ? updateCols
        : columns.filter((c) => c !== keyCol);

    if (targetCols.length === 0) {
        throw new Error('buildUpsert requires at least one column to update');
    }

    if (dialect === 'sqlite') {
        const setClause = targetCols.map((c) => `${c} = excluded.${c}`).join(', ');
        return `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders}) ON CONFLICT(${keyCol}) DO UPDATE SET ${setClause}`;
    }

    const setClause = targetCols.map((c) => `${c} = VALUES(${c})`).join(', ');
    return `INSERT INTO ${table} (${columns.join(', ')}) VALUES (${placeholders}) ON DUPLICATE KEY UPDATE ${setClause}`;
};

module.exports = {
    db,
    masterPool,
    standalonePool,
    getTenantPool,
    getActivePool,
    initSqlite,
    closeSqlite,
    resetSqlite: closeSqlite,
    createSqliteContext,
    runWithSqliteContext,
    getActiveSqlitePath,
    closeDatabase,
    testConnection,
    getConfigState,
    configureDatabase,
    attachAllShim,
    get currentMode() { return currentMode; },
    get currentDbType() { return currentDbType; },
    dbConfig,
    ensureMySQLDatabaseExists,
    sqlCastSigned,
    sqlCastUnsigned,
    sqlCastDecimal,
    sqlGreatestZero,
    sqlDaysAgo,
    sqlCurrentDate,
    sqlCurrentTimestamp,
    sqlInPlaceholders,
    buildBulkInsert,
    buildUpsert
};
