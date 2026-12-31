const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const childProcess = require('child_process');
const execFileSpy = vi.spyOn(childProcess, 'execFile');
const request = require('supertest');
const sqlite3 = require('sqlite3');
const { open } = require('sqlite');
const { createTestApp } = require('./helpers/testApp');

describe('M1-A: Cross-Dialect Layer, Schema Migrations, Auth, Users, Settings & Print Security', () => {
    let ctx;

    beforeAll(async () => {
        ctx = await createTestApp();
    });

    afterAll(async () => {
        if (ctx) {
            await ctx.teardown();
        }
    });

    describe('1. Cross-Dialect DB Abstraction & SQL Helpers', () => {
        it('returns standalone + sqlite config state and executes SQLite helpers safely', async () => {
            const {
                getConfigState,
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
            } = ctx.database;

            expect(getConfigState()).toEqual({ mode: 'standalone', dialect: 'sqlite' });

            // Dialect string assertions (MySQL vs SQLite)
            expect(sqlCastSigned('x', 'sqlite')).toBe('CAST(x AS INTEGER)');
            expect(sqlCastSigned('x', 'mysql')).toBe('CAST(x AS SIGNED)');
            expect(sqlCastUnsigned('x', 'sqlite')).toBe('CAST(x AS INTEGER)');
            expect(sqlCastUnsigned('x', 'mysql')).toBe('CAST(x AS UNSIGNED)');
            expect(sqlCastDecimal('x', 15, 2, 'sqlite')).toBe('CAST(x AS REAL)');
            expect(sqlCastDecimal('x', 15, 2, 'mysql')).toBe('CAST(x AS DECIMAL(15,2))');
            expect(sqlCastDecimal('x', 10, 0, 'mysql')).toBe('CAST(x AS DECIMAL(10,0))');
            expect(sqlCastDecimal('x', Infinity, -2, 'mysql')).toBe('CAST(x AS DECIMAL(20,2))');
            expect(sqlCastDecimal('x', NaN, -1, 'mysql')).toBe('CAST(x AS DECIMAL(20,2))');
            expect(sqlCastDecimal('x', 0, null, 'mysql')).toBe('CAST(x AS DECIMAL(20,2))');
            expect(sqlGreatestZero('stock - ?', 'sqlite')).toBe('MAX(0, stock - ?)');
            expect(sqlGreatestZero('stock - ?', 'mysql')).toBe('GREATEST(0, stock - ?)');
            expect(sqlDaysAgo(7, 'sqlite')).toBe("date('now', '-7 days')");
            expect(sqlDaysAgo(7, 'mysql')).toBe('DATE_SUB(CURDATE(), INTERVAL 7 DAY)');
            expect(sqlCurrentDate('sqlite')).toBe('CURRENT_DATE');
            expect(sqlCurrentDate('mysql')).toBe('CURDATE()');
            expect(sqlCurrentTimestamp()).toBe('CURRENT_TIMESTAMP');
            expect(sqlInPlaceholders(['a', 'b', 'c'])).toBe('?, ?, ?');

            // Live SQLite execution of generated expressions
            const [calcRows] = await ctx.db.query(
                `SELECT ${sqlCastSigned("'42'")} AS s, ${sqlGreatestZero('-15')} AS g, ${sqlDaysAgo(7)} AS d, ${sqlCurrentDate()} AS cd`
            );
            expect(calcRows[0].s).toBe(42);
            expect(calcRows[0].g).toBe(0);
            expect(calcRows[0].d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
            expect(calcRows[0].cd).toMatch(/^\d{4}-\d{2}-\d{2}$/);

            // buildBulkInsert execution
            const bulk = buildBulkInsert('categories', ['id', 'name', 'type', 'emoji'], [
                ['cat-t1', 'Kertas', 'barang', '📄'],
                ['cat-t2', 'Tinta', 'barang', '🖋️']
            ]);
            await ctx.db.query(bulk.sql, bulk.params);
            const [cats] = await ctx.db.query(
                `SELECT id, name FROM categories WHERE id IN (${sqlInPlaceholders(['cat-t1', 'cat-t2'])}) ORDER BY id`,
                ['cat-t1', 'cat-t2']
            );
            expect(cats).toHaveLength(2);
            expect(cats[1].name).toBe('Tinta');

            // buildUpsert for both dialects + live SQLite execution
            const mysqlUpsert = buildUpsert('settings', ['key', 'value'], 'key', ['value'], 'mysql');
            expect(mysqlUpsert).toContain('ON DUPLICATE KEY UPDATE value = VALUES(value)');

            const sqliteUpsert = buildUpsert('settings', ['key', 'value'], 'key', ['value'], 'sqlite');
            expect(sqliteUpsert).toContain('ON CONFLICT(key) DO UPDATE SET value = excluded.value');
            await ctx.db.query(sqliteUpsert, ['helper_test_key', 'first']);
            await ctx.db.query(sqliteUpsert, ['helper_test_key', 'second']);
            const [settingRows] = await ctx.db.query('SELECT value FROM settings WHERE key = ?', ['helper_test_key']);
            expect(settingRows[0].value).toBe('second');

            // Leading comment & CTE query classification
            const [cteRows] = await ctx.db.query(
                `-- comment header\n/* block comment */ WITH sample AS (SELECT 99 AS val) SELECT val FROM sample`
            );
            expect(cteRows[0].val).toBe(99);

            // Concurrent serialized transactions via getConnection()
            const runSerializedTx = async (catId) => {
                const conn = await ctx.db.getConnection();
                try {
                    await conn.beginTransaction();
                    await conn.query('INSERT INTO categories (id, name, type, emoji) VALUES (?, ?, ?, ?)', [catId, catId, 'barang', '📦']);
                    await conn.commit();
                } catch (err) {
                    await conn.rollback();
                    throw err;
                } finally {
                    conn.release();
                }
            };
            await Promise.all([runSerializedTx('tx-c1'), runSerializedTx('tx-c2')]);
            const [txCats] = await ctx.db.query("SELECT id FROM categories WHERE id IN ('tx-c1', 'tx-c2')");
            expect(txCats).toHaveLength(2);
        });
    });

    describe('2. Unified Schema & Legacy Migration Parity', () => {
        it('creates all unified tenant tables and required columns on fresh DB', async () => {
            const tables = await ctx.db.all("SELECT name FROM sqlite_master WHERE type='table'");
            const tableNames = tables.map((t) => t.name);

            const expectedTables = [
                'handovers',
                'tiered_pricing_rules',
                'pricing_logs',
                'expenses',
                'product_options',
                'pricing_rules',
                'log_notifikasi_wa',
                'cashier_shifts'
            ];
            for (const tbl of expectedTables) {
                expect(tableNames).toContain(tbl);
            }

            const getCols = async (table) => (await ctx.db.all(`PRAGMA table_info(${table})`)).map((c) => c.name);

            expect(await getCols('stock_movements')).toEqual(expect.arrayContaining(['date', 'created_at']));
            expect(await getCols('material_movements')).toEqual(expect.arrayContaining(['tanggal', 'created_at']));
            expect(await getCols('materials')).toEqual(expect.arrayContaining(['lokasi_rak', 'supplier_id', 'updated_at']));
            expect(await getCols('order_items')).toContain('design_cost');
            expect(await getCols('transaction_details')).toContain('note');
            expect(await getCols('transactions')).toEqual(expect.arrayContaining(['shift_id', 'dp_task_id', 'spk_id']));
            expect(await getCols('products')).toEqual(expect.arrayContaining(['is_deleted', 'type', 'updated_at']));
            expect(await getCols('spk')).toEqual(expect.arrayContaining(['updated_at', 'offset_order_id']));
            expect(await getCols('spk_logs')).toEqual(expect.arrayContaining(['old_value', 'new_value']));
            expect(await getCols('spk_handovers')).toEqual(expect.arrayContaining([
                'received_by_name', 'received_by_phone', 'signature_data', 'photo_evidence', 'notes', 'handed_by'
            ]));
            expect(await getCols('spk_payments')).toContain('status');
            expect(await getCols('dp_tasks')).toEqual(expect.arrayContaining(['started_at', 'finished_at']));
            expect(await getCols('service_orders')).toContain('updated_at');
            expect(await getCols('service_spareparts')).toContain('product_id');
            expect(await getCols('suppliers')).toContain('updated_at');
            expect(await getCols('purchases')).toContain('updated_at');
            expect(await getCols('orders')).toContain('updated_at');
            expect(await getCols('design_assignments')).toEqual(expect.arrayContaining(['file_hasil_desain', 'updated_at']));
        });

        it('safely migrates a legacy SQLite DB with existing rows and backfills timestamps symmetrically', async () => {
            const legacyPath = path.join(os.tmpdir(), `pos_legacy_${process.pid}_${crypto.randomUUID()}.sqlite`);
            const legacyDb = await open({ filename: legacyPath, driver: sqlite3.Database });

            try {
                await legacyDb.exec(`
                    CREATE TABLE stock_movements (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id TEXT, type TEXT, qty REAL, reference TEXT, notes TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
                    INSERT INTO stock_movements (product_id, type, qty, reference, notes, created_at) VALUES ('p1', 'in', 5, 'REF-1', 'legacy row', '2026-01-10 09:00:00');
                    CREATE TABLE material_movements (id INTEGER PRIMARY KEY AUTOINCREMENT, material_id TEXT, tipe TEXT, jumlah REAL, satuan TEXT, referensi TEXT, catatan TEXT, user_id TEXT, tanggal DATETIME DEFAULT CURRENT_TIMESTAMP);
                    INSERT INTO material_movements (material_id, tipe, jumlah, satuan, tanggal) VALUES ('m1', 'masuk', 10, 'm2', '2026-01-11 10:00:00');
                    CREATE TABLE spk_handovers (id INTEGER PRIMARY KEY AUTOINCREMENT, spk_id TEXT, handover_by TEXT, received_by TEXT, condition TEXT, photo TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP);
                    INSERT INTO spk_handovers (spk_id, handover_by, received_by, photo) VALUES ('spk-1', 'u1', 'Budi', 'pic.jpg');
                    CREATE TABLE spk_payments (id INTEGER PRIMARY KEY AUTOINCREMENT, spk_id TEXT, payment_type TEXT, method TEXT, amount REAL);
                    INSERT INTO spk_payments (spk_id, payment_type, method, amount) VALUES ('spk-1', 'DP', 'QRIS', 50000);
                    CREATE TABLE products (id TEXT PRIMARY KEY, code TEXT, name TEXT, sell_price REAL);
                    INSERT INTO products (id, code, name, sell_price) VALUES ('p1', 'P-01', 'Kertas A4', 5000);
                    CREATE TABLE order_items (id TEXT PRIMARY KEY, order_id TEXT, nama_item TEXT);
                    INSERT INTO order_items (id, order_id, nama_item) VALUES ('oi1', 'o1', 'Banner');
                `);

                legacyDb.query = async (sql, params) => {
                    const cleaned = sql.trim().toLowerCase();
                    if (/^(select|pragma)\b/.test(cleaned)) {
                        return [await legacyDb.all(sql, params), []];
                    }
                    const res = await legacyDb.run(sql, params);
                    return [{ affectedRows: res.changes, insertId: res.lastID }, []];
                };

                const { runMigrations } = require('../database/migrationManager');
                await runMigrations({ db: legacyDb, mode: 'standalone', dialect: 'sqlite' });
                // Verify idempotency on second run
                await runMigrations({ db: legacyDb, mode: 'standalone', dialect: 'sqlite' });

                const smRow = await legacyDb.get('SELECT date, created_at FROM stock_movements WHERE product_id = ?', ['p1']);
                expect(smRow.date).toBe('2026-01-10 09:00:00');

                const mmRow = await legacyDb.get('SELECT tanggal, created_at FROM material_movements WHERE material_id = ?', ['m1']);
                expect(mmRow.created_at).toBe('2026-01-11 10:00:00');

                const hoRow = await legacyDb.get('SELECT received_by_name, handed_by, photo_evidence FROM spk_handovers WHERE spk_id = ?', ['spk-1']);
                expect(hoRow).toEqual({ received_by_name: 'Budi', handed_by: 'u1', photo_evidence: 'pic.jpg' });

                const spkPayRow = await legacyDb.get('SELECT status FROM spk_payments WHERE spk_id = ?', ['spk-1']);
                expect(spkPayRow.status).toBe('Berhasil');

                const prodRow = await legacyDb.get('SELECT is_deleted, type FROM products WHERE id = ?', ['p1']);
                expect(prodRow.is_deleted).toBe(0);
                expect(prodRow.type).toBe('barang');
            } finally {
                await legacyDb.close();
                fs.rmSync(legacyPath, { force: true });
            }
        });

        it('migrates legacy tables missing created_at column cleanly without SQLITE_ERROR', async () => {
            const legacyPath = path.join(os.tmpdir(), `pos_nocreated_${process.pid}_${crypto.randomUUID()}.sqlite`);
            const legacyDb = await open({ filename: legacyPath, driver: sqlite3.Database });

            try {
                await legacyDb.exec(`
                    CREATE TABLE materials (id TEXT PRIMARY KEY, nama_bahan TEXT);
                    INSERT INTO materials (id, nama_bahan) VALUES ('m-legacy', 'Vinyl 280gr');
                    CREATE TABLE orders (id TEXT PRIMARY KEY, order_number TEXT);
                    INSERT INTO orders (id, order_number) VALUES ('o-legacy', 'ORD-01');
                    CREATE TABLE service_orders (id INTEGER PRIMARY KEY AUTOINCREMENT, service_no TEXT);
                    INSERT INTO service_orders (service_no) VALUES ('SRV-01');
                    CREATE TABLE spk (id TEXT PRIMARY KEY, spk_number TEXT);
                    INSERT INTO spk (id, spk_number) VALUES ('spk-legacy', 'SPK-01');
                    CREATE TABLE suppliers (id TEXT PRIMARY KEY, name TEXT);
                    INSERT INTO suppliers (id, name) VALUES ('sup-legacy', 'PT Bahan');
                    CREATE TABLE purchases (id TEXT PRIMARY KEY, invoice_no TEXT);
                    INSERT INTO purchases (id, invoice_no) VALUES ('pur-legacy', 'INV-01');
                    CREATE TABLE design_assignments (id INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT);
                    INSERT INTO design_assignments (task_id) VALUES ('task-01');
                `);

                legacyDb.query = async (sql, params) => {
                    const cleaned = sql.trim().toLowerCase();
                    if (/^(select|pragma)\b/.test(cleaned)) {
                        return [await legacyDb.all(sql, params), []];
                    }
                    const res = await legacyDb.run(sql, params);
                    return [{ affectedRows: res.changes, insertId: res.lastID }, []];
                };

                const { runMigrations } = require('../database/migrationManager');
                await runMigrations({ db: legacyDb, mode: 'standalone', dialect: 'sqlite' });

                const matRow = await legacyDb.get('SELECT created_at, updated_at FROM materials WHERE id = ?', ['m-legacy']);
                expect(matRow.created_at).toBeTruthy();
                expect(matRow.updated_at).toBeTruthy();
            } finally {
                await legacyDb.close();
                fs.rmSync(legacyPath, { force: true });
            }
        });

        it('ensures SaaS master MySQL tables and columns via ensureMasterTablesMySQL', async () => {
            const executed = [];
            const mockMasterPool = {
                query: async (sql) => {
                    executed.push(sql);
                    if (sql.startsWith('SHOW COLUMNS FROM `shops`')) {
                        return [[{ Field: 'id' }, { Field: 'shop_name' }], []];
                    }
                    return [[], []];
                }
            };
            const { ensureMasterTablesMySQL } = require('../database/migrationManager');
            await ensureMasterTablesMySQL(mockMasterPool);

            const joined = executed.join('\n');
            expect(joined).toContain('CREATE TABLE IF NOT EXISTS shops');
            expect(joined).toContain('CREATE TABLE IF NOT EXISTS platform_admins');
            expect(joined).toContain('CREATE TABLE IF NOT EXISTS subscription_payments');
            expect(joined).toContain('CREATE TABLE IF NOT EXISTS system_admins');
            expect(joined).toContain('ADD COLUMN `license_key`');
            expect(joined).toContain('ADD COLUMN `hwid_lock`');
        });
    });

    describe('3. Auth, Mode Alignment & Zod v4 Validation Middleware', () => {
        it('returns standalone info, logs in valid user, rejects invalid/inactive users and missing tokens', async () => {
            const infoRes = await request(ctx.app).get('/api/auth/info');
            expect(infoRes.status).toBe(200);
            expect(infoRes.body).toEqual({ mode: 'standalone', isSaaS: false });

            const loginRes = await request(ctx.app)
                .post('/api/auth/login')
                .send({ username: 'admin', password: 'admin123' });
            expect(loginRes.status).toBe(200);
            expect(loginRes.body.success).toBe(true);
            expect(loginRes.body.token).toBeTruthy();

            const wrongPassRes = await request(ctx.app)
                .post('/api/auth/login')
                .send({ username: 'admin', password: 'wrongpassword' });
            expect(wrongPassRes.status).toBe(401);

            await ctx.seedUser({
                id: 'u-inactive',
                name: 'Inactive User',
                username: 'inactive_user',
                password: 'secret123',
                role: 'kasir',
                isActive: false
            });
            const inactiveLoginRes = await request(ctx.app)
                .post('/api/auth/login')
                .send({ username: 'inactive_user', password: 'secret123' });
            expect(inactiveLoginRes.status).toBe(401);

            const noAuthRes = await request(ctx.app).get('/api/users');
            expect(noAuthRes.status).toBe(401);
        });

        it('uses getConfigState() in verifyToken even if process.env.APP_MODE is unset', async () => {
            const prevAppMode = process.env.APP_MODE;
            delete process.env.APP_MODE;
            try {
                const res = await request(ctx.app)
                    .get('/api/users')
                    .set(ctx.headers.adminHeader());
                expect(res.status).toBe(200);
            } finally {
                process.env.APP_MODE = prevAppMode;
            }
        });

        it('returns standardized 400 { error, details } on Zod v4 validation failure (not 500)', async () => {
            const res = await request(ctx.app)
                .post('/api/users')
                .set(ctx.headers.adminHeader())
                .send({ name: 'A', username: 'ab', password: '12', role: 'supergod' });

            expect(res.status).toBe(400);
            expect(res.body.error).toBe('Validasi gagal');
            expect(Array.isArray(res.body.details)).toBe(true);
            expect(res.body.details.length).toBeGreaterThanOrEqual(3);
            expect(res.body.details[0]).toHaveProperty('path');
            expect(res.body.details[0]).toHaveProperty('message');
        });
    });

    describe('4. Users CRUD & RBAC', () => {
        it('enforces admin-only RBAC on /api/users', async () => {
            const kasirGet = await request(ctx.app).get('/api/users').set(ctx.headers.kasirHeader());
            expect(kasirGet.status).toBe(403);

            const teknisiPost = await request(ctx.app)
                .post('/api/users')
                .set(ctx.headers.teknisiHeader())
                .send({ name: 'New User', username: 'newuser', password: 'password123', role: 'kasir' });
            expect(teknisiPost.status).toBe(403);
        });

        it('performs full user CRUD with UUID PK, 409 conflict, 404 not found, and password exclusion', async () => {
            // Create
            const createRes = await request(ctx.app)
                .post('/api/users')
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Kasir Baru',
                    username: 'kasir_baru_01',
                    password: 'password123',
                    role: 'kasir',
                    isActive: true
                });

            expect(createRes.status).toBe(201);
            expect(createRes.body.id).toMatch(/^[0-9a-f-]{36}$/i);
            expect(createRes.body.username).toBe('kasir_baru_01');
            expect(createRes.body.password).toBeUndefined();

            const createdId = createRes.body.id;

            // Duplicate username -> 409
            const dupRes = await request(ctx.app)
                .post('/api/users')
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Duplicate',
                    username: 'kasir_baru_01',
                    password: 'password123',
                    role: 'kasir'
                });
            expect(dupRes.status).toBe(409);

            // Read list (excludes password)
            const listRes = await request(ctx.app)
                .get('/api/users')
                .set(ctx.headers.adminHeader());
            expect(listRes.status).toBe(200);
            const found = listRes.body.find((u) => u.id === createdId);
            expect(found).toBeTruthy();
            expect(found.password).toBeUndefined();
            expect(found.isActive).toBe(true);

            // Update without password & omitting isActive (preserves is_active)
            const updateRes = await request(ctx.app)
                .put(`/api/users/${createdId}`)
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Kasir Updated',
                    username: 'kasir_baru_01',
                    role: 'operator'
                });
            expect(updateRes.status).toBe(200);
            expect(updateRes.body.isActive).toBe(true);
            expect(updateRes.body.role).toBe('operator');

            // Update username collision -> 409
            const collideRes = await request(ctx.app)
                .put(`/api/users/${createdId}`)
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Kasir Updated',
                    username: 'admin',
                    role: 'operator'
                });
            expect(collideRes.status).toBe(409);

            // Update non-existent ID -> 404
            const notFoundPut = await request(ctx.app)
                .put('/api/users/non-existent-id')
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Ghost',
                    username: 'ghost_user',
                    role: 'kasir'
                });
            expect(notFoundPut.status).toBe(404);

            // Delete
            const delRes = await request(ctx.app)
                .delete(`/api/users/${createdId}`)
                .set(ctx.headers.adminHeader());
            expect(delRes.status).toBe(200);

            // Delete non-existent ID -> 404
            const notFoundDel = await request(ctx.app)
                .delete(`/api/users/${createdId}`)
                .set(ctx.headers.adminHeader());
            expect(notFoundDel.status).toBe(404);
        });

        it('rejects whitespace-only passwords on create and update while allowing empty string on update', async () => {
            const createWsRes = await request(ctx.app)
                .post('/api/users')
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Whitespace Pass',
                    username: 'ws_pass_user',
                    password: '      ',
                    role: 'kasir'
                });
            expect(createWsRes.status).toBe(400);
            expect(createWsRes.body.error).toBe('Validasi gagal');

            const createTrimShortRes = await request(ctx.app)
                .post('/api/users')
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Short Trim Pass',
                    username: 'ws_short_user',
                    password: '  ab  ',
                    role: 'kasir'
                });
            expect(createTrimShortRes.status).toBe(400);

            const validCreate = await request(ctx.app)
                .post('/api/users')
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Valid User WS',
                    username: 'valid_ws_check',
                    password: 'password123',
                    role: 'kasir'
                });
            expect(validCreate.status).toBe(201);

            const updateWsRes = await request(ctx.app)
                .put(`/api/users/${validCreate.body.id}`)
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Valid User WS',
                    username: 'valid_ws_check',
                    password: '      ',
                    role: 'kasir'
                });
            expect(updateWsRes.status).toBe(400);

            const updateEmptyRes = await request(ctx.app)
                .put(`/api/users/${validCreate.body.id}`)
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Valid User WS Updated',
                    username: 'valid_ws_check',
                    password: '',
                    role: 'kasir'
                });
            expect(updateEmptyRes.status).toBe(200);
        });
    });

    describe('5. Settings, Master Options, Check-Update Auth & Restore Hardening', () => {
        it('loads public settings, saves valid settings, and rejects reserved license keys', async () => {
            const pubRes = await request(ctx.app).get('/api/settings/public');
            expect(pubRes.status).toBe(200);
            expect(Array.isArray(pubRes.body)).toBe(true);

            const saveRes = await request(ctx.app)
                .post('/api/settings')
                .set(ctx.headers.adminHeader())
                .send([
                    { key: 'store_name', value: 'Abadi Jaya Percetakan' },
                    { key: 'tax_percentage', value: 11 }
                ]);
            expect(saveRes.status).toBe(200);

            const [rows] = await ctx.db.query("SELECT value FROM settings WHERE key = 'store_name'");
            expect(rows[0].value).toBe('Abadi Jaya Percetakan');

            const reservedRes = await request(ctx.app)
                .post('/api/settings')
                .set(ctx.headers.adminHeader())
                .send([{ key: 'license_key', value: 'FORGED-KEY' }]);
            expect(reservedRes.status).toBe(400);
            expect(reservedRes.body.error).toBe('Validasi gagal');

            for (const casedKey of ['LICENSE_KEY', 'INSTALL_DATE', 'License_Key', 'Install_Date']) {
                const casedRes = await request(ctx.app)
                    .post('/api/settings')
                    .set(ctx.headers.adminHeader())
                    .send([{ key: casedKey, value: 'FORGED-KEY' }]);
                expect(casedRes.status).toBe(400);
                expect(casedRes.body.error).toBe('Validasi gagal');
            }
        });

        it('supports GET and POST /api/settings/master with defaults and RBAC', async () => {
            const getRes = await request(ctx.app)
                .get('/api/settings/master')
                .set(ctx.headers.kasirHeader());
            expect(getRes.status).toBe(200);
            expect(getRes.body.kategori_bahan).toContain('digital');
            expect(getRes.body.satuan_unit).toContain('m2');

            // Kasir cannot mutate master options
            const forbiddenRes = await request(ctx.app)
                .post('/api/settings/master')
                .set(ctx.headers.kasirHeader())
                .send({ type: 'kategori_bahan', value: 'vinyl' });
            expect(forbiddenRes.status).toBe(403);

            // Operator can add master option
            const addRes = await request(ctx.app)
                .post('/api/settings/master')
                .set(ctx.headers.operatorHeader())
                .send({ type: 'kategori_bahan', value: 'stiker_custom' });
            expect(addRes.status).toBe(201);
            expect(addRes.body.kategori_bahan).toContain('stiker_custom');

            // Duplicate add returns 200 idempotently
            const dupAddRes = await request(ctx.app)
                .post('/api/settings/master')
                .set(ctx.headers.adminHeader())
                .send({ type: 'kategori_bahan', value: 'stiker_custom' });
            expect(dupAddRes.status).toBe(200);

            // Invalid type -> 400
            const badRes = await request(ctx.app)
                .post('/api/settings/master')
                .set(ctx.headers.adminHeader())
                .send({ type: 'invalid_type', value: 'test' });
            expect(badRes.status).toBe(400);
        });

        it('enforces admin authentication on GET /api/settings/check-update', async () => {
            const unauth = await request(ctx.app).get('/api/settings/check-update');
            expect(unauth.status).toBe(401);

            const kasir = await request(ctx.app)
                .get('/api/settings/check-update')
                .set(ctx.headers.kasirHeader());
            expect(kasir.status).toBe(403);
        });

        it('hardens POST /api/settings/restore against invalid/corrupt files and restores valid SQLite backups', async () => {
            // Missing file -> 400
            const missingRes = await request(ctx.app)
                .post('/api/settings/restore')
                .set(ctx.headers.adminHeader());
            expect(missingRes.status).toBe(400);

            // Invalid extension -> 400
            const badExtRes = await request(ctx.app)
                .post('/api/settings/restore')
                .set(ctx.headers.adminHeader())
                .attach('backup', Buffer.from('not a sqlite file'), 'malicious.txt');
            expect(badExtRes.status).toBe(400);

            // Invalid SQLite magic header -> 400
            const badMagicRes = await request(ctx.app)
                .post('/api/settings/restore')
                .set(ctx.headers.adminHeader())
                .attach('backup', Buffer.from('NOT_SQLITE_FORMAT_DATA_123456'), 'fake.sqlite');
            expect(badMagicRes.status).toBe(400);

            // Corrupt payload with valid SQLite magic header -> rolls back without corrupting live DB
            const corruptWithHeader = Buffer.concat([
                Buffer.from('SQLite format 3\0', 'ascii'),
                Buffer.alloc(128, 0xff)
            ]);
            const corruptRes = await request(ctx.app)
                .post('/api/settings/restore')
                .set(ctx.headers.adminHeader())
                .attach('backup', corruptWithHeader, 'corrupt.sqlite');
            expect(corruptRes.status).toBe(400);

            // Verify live DB is still intact after rejected restore attempts
            const checkLive = await request(ctx.app)
                .get('/api/settings/master')
                .set(ctx.headers.adminHeader());
            expect(checkLive.status).toBe(200);
            expect(checkLive.body.kategori_bahan).toContain('stiker_custom');

            // Create a valid backup file from a snapshot of the current DB and restore it
            const backupBuffer = fs.readFileSync(ctx.dbPath);
            const validRestoreRes = await request(ctx.app)
                .post('/api/settings/restore')
                .set(ctx.headers.adminHeader())
                .attach('backup', backupBuffer, 'valid_backup.sqlite');
            expect(validRestoreRes.status).toBe(200);

            const afterRestore = await request(ctx.app)
                .get('/api/settings/master')
                .set(ctx.headers.adminHeader());
            expect(afterRestore.status).toBe(200);
            expect(afterRestore.body.kategori_bahan).toContain('stiker_custom');
        });
    });

    describe('6. Print Route Security & RBAC', () => {
        it('rejects PowerShell command injection payloads and control whitespace in printerName with 400 and 0 execFile calls', async () => {
            execFileSpy.mockClear();

            const payloads = [
                'EPSON; calc.exe',
                "Printer' | whoami",
                'Printer$(id)',
                'Printer`whoami`',
                'Printer" && dir',
                'Printer\nCommand',
                'Printer\r\n-EncodedCommand AAA',
                'Printer\twhoami',
                'Printer\vCommand',
                'Printer\fCommand',
                'Printer\n'
            ];

            for (const printerName of payloads) {
                const receiptRes = await request(ctx.app)
                    .post('/api/print/receipt')
                    .set(ctx.headers.kasirHeader())
                    .send({ text: 'Struk Test', printerName, mode: 'normal' });
                expect(receiptRes.status).toBe(400);
                expect(receiptRes.body.error).toBe('Validasi gagal');
                expect(Array.isArray(receiptRes.body.details)).toBe(true);

                const drawerRes = await request(ctx.app)
                    .post('/api/print/open-drawer')
                    .set(ctx.headers.kasirHeader())
                    .send({ printerName });
                expect(drawerRes.status).toBe(400);
                expect(drawerRes.body.error).toBe('Validasi gagal');
                expect(Array.isArray(drawerRes.body.details)).toBe(true);
            }

            const badPaperRes = await request(ctx.app)
                .post('/api/print/receipt')
                .set(ctx.headers.kasirHeader())
                .send({
                    text: 'Struk Test',
                    printerName: 'EPSON TM-T82',
                    mode: 'inkjet',
                    paperSize: 'A4; calc.exe'
                });
            expect(badPaperRes.status).toBe(400);
            expect(badPaperRes.body.error).toBe('Validasi gagal');
            expect(execFileSpy).not.toHaveBeenCalled();
        });

        it('enforces kasir/admin RBAC on /api/print/receipt and /api/print/open-drawer', async () => {
            const teknisiRes = await request(ctx.app)
                .post('/api/print/receipt')
                .set(ctx.headers.teknisiHeader())
                .send({ text: 'Struk Test', printerName: 'EPSON TM-T82' });
            expect(teknisiRes.status).toBe(403);

            const designerRes = await request(ctx.app)
                .post('/api/print/open-drawer')
                .set(ctx.headers.designerHeader())
                .send({ printerName: 'EPSON TM-T82' });
            expect(designerRes.status).toBe(403);
        });
    });

    describe('7. Concurrent createTestApp() Isolation', () => {
        it('isolates concurrent createTestApp() instances without cross-context DB bleed', async () => {
            const [ctx1, ctx2] = await Promise.all([createTestApp(), createTestApp()]);
            try {
                expect(ctx1.dbPath).not.toBe(ctx2.dbPath);

                const create1 = await request(ctx1.app)
                    .post('/api/users')
                    .set(ctx1.headers.adminHeader())
                    .send({
                        name: 'Isolated User One',
                        username: 'isolated_one_ctx',
                        password: 'password123',
                        role: 'kasir'
                    });
                expect(create1.status).toBe(201);

                const [rowsInCtx1] = await ctx1.db.query(
                    'SELECT username FROM users WHERE username = ?',
                    ['isolated_one_ctx']
                );
                const [rowsInCtx2] = await ctx2.db.query(
                    'SELECT username FROM users WHERE username = ?',
                    ['isolated_one_ctx']
                );
                expect(rowsInCtx1).toHaveLength(1);
                expect(rowsInCtx2).toHaveLength(0);

                // Verify concurrent /restore targets only its own context DB
                const backupBuf1 = fs.readFileSync(ctx1.dbPath);
                const restoreRes1 = await request(ctx1.app)
                    .post('/api/settings/restore')
                    .set(ctx1.headers.adminHeader())
                    .attach('backup', backupBuf1, 'ctx1_backup.sqlite');
                expect(restoreRes1.status).toBe(200);

                const [afterRestoreCtx1] = await ctx1.db.query(
                    'SELECT username FROM users WHERE username = ?',
                    ['isolated_one_ctx']
                );
                const [afterRestoreCtx2] = await ctx2.db.query(
                    'SELECT username FROM users WHERE username = ?',
                    ['isolated_one_ctx']
                );
                expect(afterRestoreCtx1).toHaveLength(1);
                expect(afterRestoreCtx2).toHaveLength(0);
            } finally {
                await Promise.all([ctx1.teardown(), ctx2.teardown()]);
            }
        });
    });
});
