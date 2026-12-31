const express = require('express');
const router = express.Router();
const fs = require('fs');
const path = require('path');
const multer = require('multer');
const mysqldump = require('mysqldump');
const {
    masterPool,
    getTenantPool,
    getActivePool,
    getConfigState,
    getActiveSqlitePath,
    closeSqlite,
    initSqlite
} = require('../config/database');
const { runMigrations } = require('../database/migrationManager');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
    updateSettingsSchema,
    masterOptionSchema,
    licenseKeySchema,
    exportProjectSchema,
    telegramReportSchema,
    testTelegramSchema
} = require('../validations/settingsSchema');
const TenantManager = require('../utils/tenantManager');
const LicenseManager = require('../utils/licenseManager');

const tempDir = path.join(__dirname, '../temp');
if (!fs.existsSync(tempDir)) {
    fs.mkdirSync(tempDir, { recursive: true });
}

const upload = multer({
    dest: tempDir,
    limits: { fileSize: 50 * 1024 * 1024 }
});

const handleSingleUpload = (fieldName) => (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
        if (err) {
            if (err instanceof multer.MulterError) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(413).json({
                        error: 'Ukuran file terlalu besar',
                        message: 'Ukuran file melebihi batas maksimal 50MB'
                    });
                }
                return res.status(400).json({ error: 'Upload file gagal', message: err.message });
            }
            return next(err);
        }
        return next();
    });
};

const DEFAULT_KATEGORI_BAHAN = ['digital', 'offset', 'atk', 'finishing'];
const DEFAULT_SATUAN_UNIT = ['lembar', 'roll', 'm2', 'pcs', 'box'];

const SQLITE_MAGIC_HEADER = Buffer.from('SQLite format 3\0', 'ascii');
const ALLOWED_SQLITE_EXTS = new Set(['.sqlite', '.db', '.backup']);
const DANGEROUS_SQL_PATTERN = /\b(CREATE\s+USER|DROP\s+USER|ALTER\s+USER|GRANT\s+|REVOKE\s+|INTO\s+OUTFILE|INTO\s+DUMPFILE|LOAD_FILE\s*\(|DROP\s+DATABASE|CREATE\s+DATABASE|ALTER\s+DATABASE|SHUTDOWN|SET\s+GLOBAL)\b/i;
const ALLOWED_RESTORE_TABLES = new Set([
    'users', 'customers', 'categories', 'products', 'cashier_shifts',
    'transactions', 'transaction_details', 'cash_flow', 'expenses', 'handovers',
    'dp_tasks', 'orders', 'order_items', 'materials', 'design_logs',
    'production_status', 'print_orders', 'digital_printing', 'offset_printing',
    'offset_products', 'product_options', 'pricing_rules', 'offset_orders',
    'design_sessions', 'tiered_pricing_rules', 'pricing_logs', 'spk',
    'spk_payments', 'spk_logs', 'spk_handovers', 'settings', 'wa_config',
    'log_notifikasi_wa', 'activity_log', 'service_orders', 'service_spareparts',
    'employees', 'attendance', 'employee_loans', 'salaries',
    'design_assignments', 'suppliers', 'purchases', 'purchase_items',
    'stock_movements', 'material_movements', 'fotocopy_prices', 'machines'
]);

const parseOptionList = (raw, fallback) => {
    if (!raw) return [...fallback];
    try {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
            const cleaned = parsed.map((v) => String(v || '').trim()).filter(Boolean);
            return cleaned.length > 0 ? cleaned : [...fallback];
        }
    } catch (_) {
        // Fallback to defaults if stored value is malformed
    }
    return [...fallback];
};

const loadMasterOptions = async (db) => {
    const [rows] = await db.query(
        'SELECT `key`, `value` FROM settings WHERE `key` IN (?, ?)',
        ['master_kategori_bahan', 'master_satuan_unit']
    );
    const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
    return {
        kategori_bahan: parseOptionList(map.master_kategori_bahan, DEFAULT_KATEGORI_BAHAN),
        satuan_unit: parseOptionList(map.master_satuan_unit, DEFAULT_SATUAN_UNIT)
    };
};

// GET Semua Settings (Authenticated)
router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query('SELECT `key`, `value` FROM settings');
        res.json(rows);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal memuat pengaturan' });
    }
});

// GET Master Bahan Options (kategori_bahan & satuan_unit)
router.get('/master', verifyToken, async (req, res) => {
    try {
        const master = await loadMasterOptions(req.db);
        res.json(master);
    } catch (e) {
        console.error('Settings Master GET Error:', e);
        res.status(500).json({ message: 'Gagal memuat data master pengaturan' });
    }
});

// POST Master Bahan Options (Add new kategori_bahan or satuan_unit)
router.post('/master', verifyToken, requireRole(['admin', 'operator']), validate(masterOptionSchema), async (req, res) => {
    try {
        const { type, value } = req.body;
        const settingKey = type === 'kategori_bahan' ? 'master_kategori_bahan' : 'master_satuan_unit';
        const master = await loadMasterOptions(req.db);
        const list = master[type];

        const exists = list.some((item) => item.toLowerCase() === value.toLowerCase());
        if (!exists) {
            list.push(value);
            const serialized = JSON.stringify(list);
            const [existing] = await req.db.query('SELECT `key` FROM settings WHERE `key` = ?', [settingKey]);
            if (existing.length > 0) {
                await req.db.query('UPDATE settings SET `value` = ? WHERE `key` = ?', [serialized, settingKey]);
            } else {
                await req.db.query('INSERT INTO settings (`key`, `value`) VALUES (?, ?)', [settingKey, serialized]);
            }
        }

        const updatedMaster = await loadMasterOptions(req.db);
        res.status(exists ? 200 : 201).json({
            message: exists ? 'Opsi sudah ada' : 'Opsi berhasil ditambahkan',
            type,
            value,
            ...updatedMaster
        });
    } catch (e) {
        console.error('Settings Master POST Error:', e);
        res.status(500).json({ message: 'Gagal menyimpan data master pengaturan' });
    }
});

// GET Public Settings (Landing Page - SaaS Aware)
router.get('/public', async (req, res) => {
    try {
        const shopId = req.query.shopId || req.header('X-Shop-Id');
        const { mode, dialect } = getConfigState();
        const isStandalone = mode === 'standalone';
        const isSqlite = dialect === 'sqlite';

        if (isStandalone) {
            const db = await getActivePool();
            const query = "SELECT `key`, `value` FROM settings WHERE `key` LIKE 'landing_%' OR `key` LIKE 'store_%' OR `key` IN ('print_prices', 'binding_prices', 'tarif_desain_per_jam')";

            let rows;
            if (isSqlite && typeof db.all === 'function') {
                rows = await db.all(query);
            } else if (typeof db.query === 'function') {
                const [dbRows] = await db.query(query);
                rows = dbRows;
            } else {
                throw new Error('Unsupported database object type for mode: ' + dialect);
            }
            return res.json(rows);
        }

        if (!shopId) return res.status(400).json({ message: 'Shop ID diperlukan (SaaS Mode).' });

        const result = await TenantManager.getShopDBName(shopId);
        if (!result) return res.status(404).json({ message: 'Toko tidak ditemukan.' });

        const tenantDb = getTenantPool(result.dbName);
        const [rows] = await tenantDb.query("SELECT `key`, `value` FROM settings WHERE `key` LIKE 'landing_%' OR `key` LIKE 'store_%' OR `key` IN ('print_prices', 'binding_prices', 'tarif_desain_per_jam')");
        res.json(rows);
    } catch (e) {
        console.error('Settings Public Error:', e);
        res.status(500).json({ message: 'Gagal memuat fitur publik: ' + e.message });
    }
});

// POST Simpan Multiple Settings
router.post('/', verifyToken, requireRole(['admin']), validate(updateSettingsSchema), async (req, res) => {
    try {
        const settings = req.body;
        const connection = await req.db.getConnection();
        try {
            await connection.beginTransaction();
            for (const s of settings) {
                const [existing] = await connection.query('SELECT `key` FROM settings WHERE `key` = ?', [s.key]);
                if (existing.length > 0) {
                    await connection.query('UPDATE settings SET `value` = ? WHERE `key` = ?', [s.value, s.key]);
                } else {
                    await connection.query('INSERT INTO settings (`key`, `value`) VALUES (?, ?)', [s.key, s.value]);
                }
            }

            await connection.query(
                'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
                [req.user.id, req.user.name, 'UPDATE_SETTINGS', 'System', `Update ${settings.length} pengaturan sistem`, req.ip || null]
            );

            await connection.commit();
            res.json({ message: 'Pengaturan berhasil disimpan' });
        } catch (dbErr) {
            await connection.rollback();
            throw dbErr;
        } finally {
            connection.release();
        }
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal menyimpan pengaturan' });
    }
});

// GET License Status (Dual-Mode Aware)
router.get('/license', verifyToken, async (req, res) => {
    try {
        const { mode, dialect } = getConfigState();

        if (mode === 'standalone') {
            let rows;
            let installDateRows;

            if (dialect === 'sqlite' && typeof req.db.all === 'function') {
                rows = await req.db.all('SELECT `value` FROM settings WHERE `key` = ?', ['license_key']);
                installDateRows = await req.db.all('SELECT `value` FROM settings WHERE `key` = ?', ['install_date']);
            } else {
                const [dbRows] = await req.db.query('SELECT `value` FROM settings WHERE `key` = ?', ['license_key']);
                rows = dbRows;
                const [idRows] = await req.db.query('SELECT `value` FROM settings WHERE `key` = ?', ['install_date']);
                installDateRows = idRows;
            }

            const manager = new LicenseManager();
            const result = manager.verifyLicense(rows && rows[0] ? rows[0].value : '');

            let installDate = installDateRows && installDateRows.length > 0 ? new Date(installDateRows[0].value) : null;
            if (!installDate) {
                installDate = new Date();
            }

            const msPerDay = 1000 * 60 * 60 * 24;
            const daysSinceInstall = (new Date() - installDate) / msPerDay;
            const isTrial = daysSinceInstall <= 3;
            const trialDaysLeft = Math.max(0, Math.ceil(3 - daysSinceInstall));

            return res.json({
                activated: result.isValid,
                message: result.message || 'Status Lisensi Offline',
                expiryDate: result.expiryDate,
                clientName: result.clientName,
                hardwareId: LicenseManager.getHardwareId(),
                isTrial: !result.isValid && isTrial,
                trialDaysLeft: !result.isValid && isTrial ? trialDaysLeft : 0
            });
        }

        const [shops] = await masterPool.query(
            'SELECT shop_name, subscription_status, expiry_date, subscription_plan FROM shops WHERE id = ?',
            [req.user.shopId]
        );

        if (shops.length === 0) {
            return res.json({ activated: false, message: 'Shop not found' });
        }

        const shop = shops[0];
        res.json({
            activated: shop.subscription_status === 'active' || shop.subscription_status === 'trial',
            status: shop.subscription_status,
            expiryDate: shop.expiry_date,
            plan: shop.subscription_plan,
            clientName: shop.shop_name,
            hardwareId: 'SaaS-Cloud-ID',
            isSaaS: true
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal memuat info lisensi' });
    }
});

/**
 * POST /api/settings/license
 * Activate/Save license key
 */
router.post('/license', verifyToken, requireRole(['admin']), validate(licenseKeySchema), async (req, res) => {
    try {
        const { licenseKey } = req.body;
        const { mode } = getConfigState();

        if (mode === 'standalone') {
            const manager = new LicenseManager();
            const result = manager.verifyLicense(licenseKey);

            if (!result.isValid) {
                return res.status(400).json({ message: result.message || 'Lisensi tidak valid' });
            }

            const [existing] = await req.db.query('SELECT `key` FROM settings WHERE `key` = ?', ['license_key']);
            if (existing.length > 0) {
                await req.db.query('UPDATE settings SET `value` = ? WHERE `key` = ?', [licenseKey, 'license_key']);
            } else {
                await req.db.query('INSERT INTO settings (`key`, `value`) VALUES (?, ?)', ['license_key', licenseKey]);
            }

            await req.db.query(
                'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
                [req.user.id, req.user.name, 'ACTIVATE_LICENSE', 'License', `Aktivasi produk untuk ${result.clientName}`, req.ip || null]
            );

            return res.json({
                success: true,
                message: 'Aktivasi berhasil',
                clientName: result.clientName,
                expiryDate: result.expiryDate,
                hardwareId: result.hwid
            });
        }

        res.status(400).json({ message: 'Mode SaaS tidak menggunakan endpoint ini.' });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal memproses aktivasi: ' + e.message });
    }
});

/**
 * DELETE /api/settings/license
 * Reset/Remove license key
 */
router.delete('/license', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const { mode } = getConfigState();

        if (mode === 'standalone') {
            await req.db.query('DELETE FROM settings WHERE `key` = ?', ['license_key']);

            await req.db.query(
                'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
                [req.user.id, req.user.name, 'RESET_LICENSE', 'License', 'Menghapus lisensi offline (Ganti PC)', req.ip || null]
            );

            return res.json({ success: true, message: 'Lisensi offline berhasil direset.' });
        }

        res.json({
            success: true,
            message: 'Mode SaaS: Lisensi dikelola secara terpusat oleh sistem cloud.'
        });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal mereset lisensi: ' + e.message });
    }
});

// GET Activity Logs (Tenant Specific)
router.get('/logs', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT 
                al.id, 
                al.user_id, 
                u.username,
                COALESCE(u.name, al.user_name) as user_name, 
                al.action, 
                al.detail as details, 
                al.target,
                al.ip_address,
                al.timestamp as created_at
            FROM activity_log al
            LEFT JOIN users u ON al.user_id = u.id
            ORDER BY al.id DESC
            LIMIT 200
        `);
        res.json(rows);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal memuat log' });
    }
});

// GET Backup
router.get('/backup', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const { mode, dialect } = getConfigState();
        const isSqlite = mode === 'standalone' && dialect === 'sqlite';
        const isMysqlStandalone = mode === 'standalone' && dialect === 'mysql';
        const isSaas = mode === 'saas';

        if (isSqlite) {
            const dbPath = getActiveSqlitePath();
            if (fs.existsSync(dbPath)) {
                res.download(dbPath, `pos_backup_${new Date().toISOString().slice(0, 10)}.sqlite`);
                return;
            }
            return res.status(404).json({ message: 'Database file not found' });
        } else if (isMysqlStandalone || isSaas) {
            let dbName;
            const configPath = process.env.DB_CONFIG_PATH || path.join(__dirname, '../database/db-config.json');
            let externalConfig = {};
            if (fs.existsSync(configPath)) {
                try { externalConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')); } catch (_) {}
            }

            if (isSaas) {
                const result = await TenantManager.getShopDBName(req.user.shopId);
                if (!result) return res.status(404).json({ message: 'Toko tidak ditemukan.' });
                dbName = result.dbName;
            } else {
                dbName = externalConfig.DB_NAME || (externalConfig.mysql && externalConfig.mysql.database) || process.env.DB_NAME || 'pos_abadi';
            }

            if (!fs.existsSync(tempDir)) {
                fs.mkdirSync(tempDir, { recursive: true });
            }

            const dumpPath = path.join(tempDir, `backup_${Date.now()}.sql`);

            await mysqldump({
                connection: {
                    host: externalConfig.DB_HOST || (externalConfig.mysql && externalConfig.mysql.host) || process.env.DB_HOST || '127.0.0.1',
                    user: externalConfig.DB_USER || (externalConfig.mysql && externalConfig.mysql.user) || process.env.DB_USER || 'root',
                    password: externalConfig.DB_PASS || (externalConfig.mysql && externalConfig.mysql.password) || process.env.DB_PASS || '',
                    database: dbName
                },
                dumpToFile: dumpPath
            });

            res.download(dumpPath, `pos_backup_${new Date().toISOString().slice(0, 10)}.sql`, () => {
                if (fs.existsSync(dumpPath)) fs.unlinkSync(dumpPath);
            });
            return;
        }
        res.status(400).json({ message: 'Mode backup tidak didukung' });
    } catch (e) {
        console.error('Backup error:', e);
        res.status(500).json({ message: 'Gagal melakukan backup: ' + e.message });
    }
});

// POST Export to Project Root (for GitHub Sync)
router.post('/export-project', verifyToken, requireRole(['admin']), validate(exportProjectSchema), async (req, res) => {
    try {
        const { password } = req.body;
        const [users] = await req.db.query('SELECT password FROM users WHERE username = ?', [req.user.username]);
        if (users.length === 0) {
            return res.status(404).json({ message: 'User tidak ditemukan' });
        }

        const bcrypt = require('bcryptjs');
        const isMatch = await bcrypt.compare(password, users[0].password);
        if (!isMatch) {
            return res.status(401).json({ message: 'Password salah!' });
        }

        const { mode, dialect } = getConfigState();
        const isMysql = mode === 'standalone' && dialect === 'mysql';
        if (!isMysql) return res.status(400).json({ message: 'Fitur ini hanya untuk database MySQL' });

        const configPath = process.env.DB_CONFIG_PATH || path.join(__dirname, '../database/db-config.json');
        let externalConfig = {};
        if (fs.existsSync(configPath)) {
            try { externalConfig = JSON.parse(fs.readFileSync(configPath, 'utf8')); } catch (_) {}
        }

        const dbName = externalConfig.DB_NAME || (externalConfig.mysql && externalConfig.mysql.database) || process.env.DB_NAME || 'pos_abadi';
        const exportPath = path.join(__dirname, '../../db_pos_abadi.sql');

        await mysqldump({
            connection: {
                host: externalConfig.DB_HOST || (externalConfig.mysql && externalConfig.mysql.host) || process.env.DB_HOST || '127.0.0.1',
                user: externalConfig.DB_USER || (externalConfig.mysql && externalConfig.mysql.user) || process.env.DB_USER || 'root',
                password: (externalConfig.DB_PASS || (externalConfig.mysql && externalConfig.mysql.password) || process.env.DB_PASS || '').trim(),
                database: dbName
            },
            dumpToFile: exportPath
        });

        res.json({ message: 'Database berhasil diekspor ke folder project!', path: 'db_pos_abadi.sql' });
    } catch (e) {
        console.error('ERROR EKSPOR:', e.message);
        res.status(500).json({ message: 'Gagal ekspor: ' + e.message });
    }
});

// POST Restore (Hardened SQLite & MySQL)
router.post('/restore', verifyToken, requireRole(['admin']), handleSingleUpload('backup'), async (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: 'File backup diperlukan' });
    }

    const uploadedPath = req.file.path;
    const uploadedExt = path.extname(req.file.originalname || '').toLowerCase();

    try {
        const { mode, dialect } = getConfigState();
        const isSqlite = mode === 'standalone' && dialect === 'sqlite';
        const isMysqlStandalone = mode === 'standalone' && dialect === 'mysql';
        const isSaas = mode === 'saas';

        if (isSqlite) {
            if (!ALLOWED_SQLITE_EXTS.has(uploadedExt)) {
                return res.status(400).json({ message: 'Ekstensi file backup SQLite tidak valid (harus .sqlite, .db, atau .backup)' });
            }

            // Validate exact 16-byte SQLite header
            const headerBuf = Buffer.alloc(16);
            const fd = fs.openSync(uploadedPath, 'r');
            let bytesRead = 0;
            try {
                bytesRead = fs.readSync(fd, headerBuf, 0, 16, 0);
            } finally {
                fs.closeSync(fd);
            }

            if (bytesRead < 16 || !headerBuf.equals(SQLITE_MAGIC_HEADER)) {
                return res.status(400).json({ message: 'File backup SQLite tidak valid atau rusak (header SQLite tidak cocok)' });
            }

            const dbPath = getActiveSqlitePath();
            const backupPath = `${dbPath}.${Date.now()}.bak`;
            let hasBackup = false;

            await closeSqlite();
            fs.rmSync(`${dbPath}-wal`, { force: true });
            fs.rmSync(`${dbPath}-shm`, { force: true });

            if (fs.existsSync(dbPath)) {
                fs.copyFileSync(dbPath, backupPath);
                hasBackup = true;
            }

            try {
                fs.copyFileSync(uploadedPath, dbPath);
                const restoredDb = await initSqlite();
                const integrityRows = await restoredDb.all('PRAGMA integrity_check');
                const integrityStatus = integrityRows?.[0]?.integrity_check;

                if (integrityStatus !== 'ok') {
                    throw new Error(`PRAGMA integrity_check gagal: ${integrityStatus || 'unknown'}`);
                }

                await runMigrations({ db: restoredDb, mode, dialect });

                await restoredDb.query(
                    'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
                    [req.user.id, req.user.name, 'RESTORE_DB', 'System', 'Memulihkan database SQLite', req.ip || null]
                );

                if (hasBackup && fs.existsSync(backupPath)) {
                    fs.unlinkSync(backupPath);
                }

                return res.json({ message: 'Database berhasil dipulihkan' });
            } catch (restoreErr) {
                await closeSqlite();
                fs.rmSync(`${dbPath}-wal`, { force: true });
                fs.rmSync(`${dbPath}-shm`, { force: true });
                if (hasBackup && fs.existsSync(backupPath)) {
                    fs.copyFileSync(backupPath, dbPath);
                    fs.unlinkSync(backupPath);
                    await initSqlite();
                }
                return res.status(400).json({ message: 'File backup SQLite rusak atau gagal diverifikasi: ' + restoreErr.message });
            }
        } else if (isMysqlStandalone || isSaas) {
            if (uploadedExt !== '.sql') {
                return res.status(400).json({ message: 'Ekstensi file restore MySQL harus .sql' });
            }

            const sqlContent = fs.readFileSync(uploadedPath, 'utf8');
            if (!sqlContent || !sqlContent.trim()) {
                return res.status(400).json({ message: 'File SQL kosong' });
            }

            if (DANGEROUS_SQL_PATTERN.test(sqlContent)) {
                return res.status(400).json({ message: 'File SQL mengandung perintah berbahaya yang ditolak' });
            }

            const hasValidStatement = /\b(CREATE\s+TABLE|INSERT\s+INTO)\b/i.test(sqlContent);
            if (!hasValidStatement) {
                return res.status(400).json({ message: 'File SQL tidak berisi pernyataan CREATE TABLE atau INSERT INTO yang valid' });
            }

            const tableNames = [];
            const createRegex = /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?`?([a-zA-Z0-9_]+)`?/gi;
            let match;
            while ((match = createRegex.exec(sqlContent)) !== null) {
                const tbl = match[1];
                if (!/^[a-zA-Z0-9_]+$/.test(tbl) || !ALLOWED_RESTORE_TABLES.has(tbl)) {
                    return res.status(400).json({ message: `Nama tabel tidak diizinkan dalam file restore: ${tbl}` });
                }
                tableNames.push(tbl);
            }

            const insertRegex = /INSERT\s+(?:IGNORE\s+)?INTO\s+`?([a-zA-Z0-9_]+)`?/gi;
            while ((match = insertRegex.exec(sqlContent)) !== null) {
                const tbl = match[1];
                if (!/^[a-zA-Z0-9_]+$/.test(tbl) || !ALLOWED_RESTORE_TABLES.has(tbl)) {
                    return res.status(400).json({ message: `Nama tabel INSERT tidak diizinkan dalam file restore: ${tbl}` });
                }
            }

            const connection = await req.db.getConnection();
            try {
                await connection.query('SET FOREIGN_KEY_CHECKS=0');

                for (const tableName of tableNames) {
                    await connection.query(`DROP TABLE IF EXISTS \`${tableName}\``);
                }

                await connection.query(sqlContent);
                await connection.query('SET FOREIGN_KEY_CHECKS=1');

                await connection.query(
                    'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
                    [req.user.id, req.user.name, 'RESTORE_DB', 'System', 'Memulihkan database MySQL', req.ip || null]
                );

                return res.json({ message: 'Database berhasil dipulihkan' });
            } catch (dbErr) {
                await connection.query('SET FOREIGN_KEY_CHECKS=1');
                throw dbErr;
            } finally {
                connection.release();
            }
        }

        return res.status(400).json({ message: 'Mode restore tidak didukung' });
    } catch (e) {
        console.error('Restore error:', e);
        return res.status(500).json({ message: 'Gagal memulihkan database: ' + e.message });
    } finally {
        if (uploadedPath && fs.existsSync(uploadedPath)) {
            try { fs.unlinkSync(uploadedPath); } catch (_) {}
        }
    }
});

// Send Manual Telegram Report
router.post('/telegram-report', verifyToken, validate(telegramReportSchema), async (req, res) => {
    try {
        const { type } = req.body;
        const { sendDailyReport, sendStockReport } = require('../utils/notificationHelper');

        if (type === 'daily') {
            await sendDailyReport(req.db);
        } else {
            await sendStockReport(req.db);
        }

        res.json({ success: true, message: `Laporan ${type} berhasil dikirim ke Telegram` });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal mengirim laporan: ' + e.message });
    }
});

// Test Telegram Notification
router.post('/test-telegram', verifyToken, requireRole(['admin']), validate(testTelegramSchema), async (req, res) => {
    try {
        const { telegram_bot_token, telegram_chat_id } = req.body;
        const { sendTelegramNotification } = require('../utils/notificationHelper');

        await sendTelegramNotification(
            '🧪 <b>TEST NOTIFIKASI</b>\n\nSelamat! Integrasi Telegram Anda berhasil dikonfigurasi pada sistem POS Abadi Jaya.',
            {
                telegram_bot_token,
                telegram_chat_id,
                telegram_enabled: true
            }
        );

        res.json({ message: 'Pesan tes berhasil dikirim ke Telegram' });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal mengirim pesan tes: ' + e.message });
    }
});

// GET Check for System Updates (Admin-only, 5s timeout)
router.get('/check-update', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const https = require('https');
        const options = {
            hostname: 'api.github.com',
            path: '/repos/abadijayacopier/pos-percetakan/commits/main',
            timeout: 5000,
            headers: {
                'User-Agent': 'POS-Abadi-Jaya',
                'Accept': 'application/vnd.github.v3+json'
            }
        };

        const githubReq = https.get(options, (apiRes) => {
            let data = '';
            apiRes.on('data', (chunk) => { data += chunk; });
            apiRes.on('end', () => {
                if (res.headersSent) return;
                try {
                    if (apiRes.statusCode !== 200) {
                        return res.status(apiRes.statusCode).json({ message: 'GitHub API Error: ' + apiRes.statusMessage });
                    }
                    const commit = JSON.parse(data);
                    const packageJson = require('../../package.json');

                    return res.json({
                        currentVersion: packageJson.version,
                        latestCommit: {
                            sha: commit.sha,
                            message: commit.commit?.message,
                            date: commit.commit?.author?.date,
                            author: commit.commit?.author?.name,
                            url: commit.html_url
                        }
                    });
                } catch (parseErr) {
                    return res.status(500).json({ message: 'Gagal parse data update' });
                }
            });
        });

        githubReq.setTimeout(5000, () => {
            githubReq.destroy(new Error('Request timeout'));
        });

        githubReq.on('error', (e) => {
            if (!res.headersSent) {
                res.status(504).json({ message: 'Gagal koneksi ke GitHub: ' + e.message });
            }
        });
    } catch (e) {
        console.error('Update Check Error:', e);
        if (!res.headersSent) {
            res.status(500).json({ message: 'Internal Server Error saat cek update' });
        }
    }
});

module.exports = router;
