const {
    getActivePool,
    getConfigState,
    masterPool,
    ensureMySQLDatabaseExists
} = require('../config/database');

const isTestEnv = () => process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

const logInfo = (...args) => {
    if (!isTestEnv()) {
        console.log(...args);
    }
};

/**
 * ╔══════════════════════════════════════════════════════════════════════════╗
 * ║         PUSAT KENDALI DATABASE (DATABASE LOCK) - UNIFIED PRO MAX         ║
 * ║    Menyatukan Seluruh Modul: Digital Printing, Offset, SPK, & Finance     ║
 * ╚══════════════════════════════════════════════════════════════════════════╝
 */
const runMigrations = async (options = {}) => {
    try {
        logInfo('🚀 Checking database integrity & migrations...');
        const configState = getConfigState();
        const mode = options.mode || configState.mode;
        const dialect = options.dialect || configState.dialect;

        // 0. Ensure SaaS Master DB tables if in SaaS mode
        if (mode === 'saas') {
            const targetMaster = options.masterPool || masterPool;
            if (targetMaster) {
                await ensureMasterTablesMySQL(targetMaster);
            }
        }

        // 1. Auto-Create MySQL Database if missing
        if (dialect === 'mysql') {
            await ensureMySQLDatabaseExists();
        }

        const db = options.db || await getActivePool();
        if (!db) {
            throw new Error(`No active database handle for mode=${mode}, dialect=${dialect}`);
        }

        if (dialect === 'sqlite') {
            await ensureUnifiedTablesSQLite(db);
            await patchUnifiedColumnsSQLite(db);
        } else {
            await ensureUnifiedTablesMySQL(db);
            await patchUnifiedColumnsMySQL(db);
        }

        logInfo('✅ Database unified & locked!');
    } catch (error) {
        console.error('❌ Migration Error:', error.message);
        throw error;
    }
};

/**
 * SAAS MASTER DATABASE SCHEMA (MySQL)
 */
async function ensureMasterTablesMySQL(masterDb) {
    const schemas = [
        `CREATE TABLE IF NOT EXISTS shops (
            id INT AUTO_INCREMENT PRIMARY KEY,
            shop_name VARCHAR(150) NOT NULL,
            subdomain VARCHAR(100) UNIQUE NOT NULL,
            db_name VARCHAR(100) UNIQUE NOT NULL,
            owner_email VARCHAR(150) DEFAULT NULL,
            status VARCHAR(50) DEFAULT 'trial',
            subscription_status VARCHAR(50) DEFAULT 'trial',
            subscription_plan VARCHAR(50) DEFAULT 'basic',
            expiry_date DATETIME DEFAULT NULL,
            license_key VARCHAR(255) DEFAULT NULL,
            hwid_lock VARCHAR(255) DEFAULT NULL,
            max_devices INT DEFAULT 1,
            license_expires_at TIMESTAMP NULL DEFAULT NULL,
            trial_ends_at TIMESTAMP NULL DEFAULT NULL,
            last_hwid_update TIMESTAMP NULL DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
        `CREATE TABLE IF NOT EXISTS platform_admins (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(100) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            name VARCHAR(150) DEFAULT NULL,
            is_active TINYINT(1) DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
        `CREATE TABLE IF NOT EXISTS subscription_payments (
            id VARCHAR(100) PRIMARY KEY,
            shop_id INT NOT NULL,
            amount DECIMAL(15,2) NOT NULL DEFAULT 0,
            plan VARCHAR(50) DEFAULT NULL,
            duration_months INT DEFAULT 1,
            snap_token VARCHAR(255) DEFAULT NULL,
            status VARCHAR(50) DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`,
        `CREATE TABLE IF NOT EXISTS system_admins (
            id INT AUTO_INCREMENT PRIMARY KEY,
            username VARCHAR(100) UNIQUE NOT NULL,
            password VARCHAR(255) NOT NULL,
            role VARCHAR(50) DEFAULT 'superadmin',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`
    ];

    for (const sql of schemas) {
        await masterDb.query(sql);
    }

    // Patch legacy shops table if missing licensing/subscription columns
    const [columns] = await masterDb.query('SHOW COLUMNS FROM `shops`');
    const existing = columns.map((c) => c.Field);
    const shopCols = [
        { name: 'status', type: "VARCHAR(50) DEFAULT 'trial'" },
        { name: 'subscription_status', type: "VARCHAR(50) DEFAULT 'trial'" },
        { name: 'subscription_plan', type: "VARCHAR(50) DEFAULT 'basic'" },
        { name: 'expiry_date', type: 'DATETIME DEFAULT NULL' },
        { name: 'license_key', type: 'VARCHAR(255) DEFAULT NULL' },
        { name: 'hwid_lock', type: 'VARCHAR(255) DEFAULT NULL' },
        { name: 'max_devices', type: 'INT DEFAULT 1' },
        { name: 'license_expires_at', type: 'TIMESTAMP NULL DEFAULT NULL' },
        { name: 'trial_ends_at', type: 'TIMESTAMP NULL DEFAULT NULL' },
        { name: 'last_hwid_update', type: 'TIMESTAMP NULL DEFAULT NULL' }
    ];

    for (const col of shopCols) {
        if (!existing.includes(col.name)) {
            await masterDb.query(`ALTER TABLE \`shops\` ADD COLUMN \`${col.name}\` ${col.type}`);
        }
    }
}

/**
 * STRUKTUR TABEL UNTUK SQLITE (STANDALONE)
 */
async function ensureUnifiedTablesSQLite(db) {
    const schemas = [
        // 1. CORE MODULE
        `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT, username TEXT UNIQUE, password TEXT, role TEXT, is_active INTEGER DEFAULT 1, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, name TEXT, phone TEXT, address TEXT, type TEXT DEFAULT 'walkin', company TEXT, total_trx INTEGER DEFAULT 0, total_spend REAL DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS categories (id TEXT PRIMARY KEY, name TEXT, type TEXT, emoji TEXT)`,
        `CREATE TABLE IF NOT EXISTS products (id TEXT PRIMARY KEY, code TEXT UNIQUE, name TEXT, category_id TEXT, buy_price REAL DEFAULT 0, sell_price REAL DEFAULT 0, stock REAL DEFAULT 0, min_stock REAL DEFAULT 0, unit TEXT DEFAULT 'pcs', type TEXT DEFAULT 'barang', emoji TEXT, image TEXT, material_id TEXT DEFAULT NULL, material_qty REAL DEFAULT 1.0, is_deleted INTEGER NOT NULL DEFAULT 0, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,

        // 2. TRANSACTION, SHIFTS & FINANCE
        `CREATE TABLE IF NOT EXISTS cashier_shifts (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, user_name TEXT, opening_cash REAL NOT NULL DEFAULT 0, closing_cash REAL DEFAULT NULL, expected_cash REAL DEFAULT NULL, discrepancy REAL DEFAULT NULL, status TEXT NOT NULL DEFAULT 'open', notes TEXT, opened_at DATETIME DEFAULT CURRENT_TIMESTAMP, closed_at DATETIME DEFAULT NULL)`,
        `CREATE TABLE IF NOT EXISTS transactions (id TEXT PRIMARY KEY, invoice_no TEXT UNIQUE, date DATETIME, customer_id TEXT, customer_name TEXT, user_id TEXT, user_name TEXT, type TEXT, subtotal REAL, discount REAL, total REAL, paid REAL, change_amount REAL, payment_type TEXT, tax_amount REAL DEFAULT 0, status TEXT DEFAULT 'unpaid', notes TEXT, customer_wa TEXT, shift_id TEXT DEFAULT NULL, dp_task_id TEXT DEFAULT NULL, spk_id TEXT DEFAULT NULL)`,
        `CREATE TABLE IF NOT EXISTS transaction_details (id TEXT PRIMARY KEY, transaction_id TEXT, product_id TEXT, name TEXT, qty REAL, price REAL, subtotal REAL, discount REAL, note TEXT DEFAULT NULL)`,
        `CREATE TABLE IF NOT EXISTS cash_flow (id TEXT PRIMARY KEY, date DATE, type TEXT, category TEXT, amount REAL, description TEXT, reference_id TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS expenses (id TEXT PRIMARY KEY, kategori TEXT NOT NULL, nominal REAL NOT NULL DEFAULT 0, tanggal DATE NOT NULL, keterangan TEXT, bukti_foto TEXT, requested_by TEXT, status_approval TEXT NOT NULL DEFAULT 'pending', approved_by TEXT, approved_at DATETIME, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS handovers (id INTEGER PRIMARY KEY AUTOINCREMENT, transaction_id TEXT NOT NULL, invoice_no TEXT, customer_name TEXT, receiver_name TEXT, receiver_phone TEXT, notes TEXT, handover_date DATETIME DEFAULT CURRENT_TIMESTAMP, handover_by TEXT)`,

        // 3. DIGITAL PRINTING (TASK-BASED)
        `CREATE TABLE IF NOT EXISTS dp_tasks (
            id TEXT PRIMARY KEY, status TEXT DEFAULT 'menunggu_desain',
            customerName TEXT, customerId TEXT, title TEXT,
            material_id TEXT, material_name TEXT,
            dimensions_w REAL DEFAULT 0, dimensions_h REAL DEFAULT 0,
            material_price REAL DEFAULT 0, design_price REAL DEFAULT 0,
            priority TEXT DEFAULT 'normal', pesan_desainer TEXT,
            type TEXT DEFAULT 'digital', qty INTEGER DEFAULT 1,
            dp_amount REAL DEFAULT 0, is_paid INTEGER DEFAULT 0,
            file_url TEXT, designer_id TEXT, designer_name TEXT,
            operator_id TEXT, operator_name TEXT, denda_batal REAL DEFAULT 0,
            started_at DATETIME DEFAULT NULL, finished_at DATETIME DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,

        // 4. PRINTING (MULTI-ITEM ARCHITECTURE)
        `CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, order_number TEXT UNIQUE, customer_id TEXT, customer_name TEXT, user_id TEXT, total_harga REAL, status_pembayaran TEXT DEFAULT 'belum_bayar', dp_amount REAL, remaining REAL, metode_pembayaran TEXT, deadline DATE, catatan TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS order_items (id TEXT PRIMARY KEY, order_id TEXT, layanan TEXT, nama_item TEXT, material_id TEXT, ukuran_p REAL, ukuran_l REAL, luas_total REAL, quantity INTEGER, harga_satuan REAL, design_cost REAL NOT NULL DEFAULT 0, subtotal REAL, file_desain TEXT, catatan TEXT)`,
        `CREATE TABLE IF NOT EXISTS materials (id TEXT PRIMARY KEY, barcode TEXT, nama_bahan TEXT, kategori TEXT, satuan TEXT, harga_modal REAL DEFAULT 0, harga_jual REAL DEFAULT 0, stok_saat_ini REAL DEFAULT 0, stok_minimum REAL DEFAULT 0, lokasi_rak TEXT DEFAULT NULL, supplier_id TEXT DEFAULT NULL, is_active INTEGER DEFAULT 1, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS design_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, order_item_id TEXT, technician_id TEXT, start_time DATETIME, end_time DATETIME, total_durasi_menit INTEGER, tarif_per_jam REAL DEFAULT 50000, total_biaya_desain REAL, catatan TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS production_status (id INTEGER PRIMARY KEY AUTOINCREMENT, order_item_id TEXT UNIQUE, status TEXT DEFAULT 'menunggu', catatan_teknis TEXT, link_file_desain TEXT, foto_sebelum TEXT, foto_sesudah TEXT, operator_id TEXT, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS print_orders (
            id TEXT PRIMARY KEY, order_no TEXT UNIQUE, customer_id TEXT, customer_name TEXT,
            type TEXT, description TEXT, specs TEXT, qty INTEGER, unit TEXT,
            total_price REAL DEFAULT 0, dp_amount REAL DEFAULT 0, remaining REAL DEFAULT 0,
            shipping_cost REAL DEFAULT 0, deadline DATETIME, status TEXT DEFAULT 'pending', notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS digital_printing (id TEXT PRIMARY KEY, name TEXT, price REAL DEFAULT 0, unit TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS offset_printing (id TEXT PRIMARY KEY, name TEXT, price REAL DEFAULT 0, unit TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,

        // 5. OFFSET PRINTING & PRICING
        `CREATE TABLE IF NOT EXISTS offset_products (id TEXT PRIMARY KEY, nama_produk TEXT, deskripsi_singkat TEXT, harga_base REAL DEFAULT 0, satuan TEXT, is_best_seller INTEGER DEFAULT 0, image_url TEXT)`,
        `CREATE TABLE IF NOT EXISTS product_options (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, kategori_opsi TEXT NOT NULL, label_opsi TEXT NOT NULL, tambahan_biaya REAL NOT NULL DEFAULT 0, FOREIGN KEY (product_id) REFERENCES offset_products(id) ON DELETE CASCADE)`,
        `CREATE TABLE IF NOT EXISTS pricing_rules (id TEXT PRIMARY KEY, product_id TEXT NOT NULL, min_qty INTEGER NOT NULL DEFAULT 0, max_qty INTEGER NOT NULL DEFAULT 0, unit_price REAL NOT NULL DEFAULT 0, FOREIGN KEY (product_id) REFERENCES offset_products(id) ON DELETE CASCADE)`,
        `CREATE TABLE IF NOT EXISTS offset_orders (id TEXT PRIMARY KEY, order_number TEXT UNIQUE, product_id TEXT, customer_id TEXT, qty INTEGER DEFAULT 1, spesifikasi_json TEXT, total_estimasi_produksi REAL DEFAULT 0, total_biaya_desain REAL DEFAULT 0, grand_total REAL DEFAULT 0, status_order TEXT DEFAULT 'Pending', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS design_sessions (id TEXT PRIMARY KEY, technician_id TEXT, order_id TEXT, start_time DATETIME, end_time DATETIME, current_duration INTEGER DEFAULT 0, hourly_rate REAL DEFAULT 50000, status TEXT DEFAULT 'Running')`,
        `CREATE TABLE IF NOT EXISTS tiered_pricing_rules (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id TEXT NOT NULL, min_kuantitas INTEGER NOT NULL, max_kuantitas INTEGER DEFAULT NULL, diskon_persen REAL DEFAULT 0, harga_per_unit_akhir REAL NOT NULL, urutan_tier INTEGER NOT NULL, FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE)`,
        `CREATE TABLE IF NOT EXISTS pricing_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, product_id TEXT NOT NULL, user_id TEXT NOT NULL, payload_sebelum TEXT, payload_sesudah TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE, FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE)`,

        // 6. SPK WORKFLOW
        `CREATE TABLE IF NOT EXISTS spk (
            id TEXT PRIMARY KEY, spk_number TEXT UNIQUE, customer_id TEXT, customer_name TEXT,
            customer_phone TEXT, customer_company TEXT,
            product_name TEXT, product_qty INTEGER, product_unit TEXT, kategori TEXT,
            specs_material TEXT, specs_finishing TEXT, specs_notes TEXT,
            biaya_cetak REAL DEFAULT 0, biaya_material REAL DEFAULT 0, biaya_finishing REAL DEFAULT 0,
            biaya_desain REAL DEFAULT 0, biaya_lainnya REAL DEFAULT 0,
            total_biaya REAL, dp_amount REAL, sisa_tagihan REAL,
            status TEXT DEFAULT 'Menunggu Antrian', priority TEXT DEFAULT 'Normal',
            assigned_to TEXT, created_by TEXT, deadline DATETIME, completed_at DATETIME,
            offset_order_id TEXT DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS spk_logs (id INTEGER PRIMARY KEY AUTOINCREMENT, spk_id TEXT, user_id TEXT, action TEXT, description TEXT, old_value TEXT DEFAULT NULL, new_value TEXT DEFAULT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS spk_payments (id INTEGER PRIMARY KEY AUTOINCREMENT, spk_id TEXT, payment_type TEXT, method TEXT, amount REAL, bank_ref TEXT, paid_by TEXT, status TEXT NOT NULL DEFAULT 'Berhasil', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS spk_handovers (id INTEGER PRIMARY KEY AUTOINCREMENT, spk_id TEXT, received_by_name TEXT, received_by_phone TEXT, signature_data TEXT, photo_evidence TEXT, notes TEXT, handed_by TEXT, handover_by TEXT, received_by TEXT, condition TEXT, photo TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,

        // 7. SYSTEM, CONFIG & WA LOGGING
        `CREATE TABLE IF NOT EXISTS settings (id INTEGER PRIMARY KEY AUTOINCREMENT, key TEXT UNIQUE, value TEXT)`,
        `CREATE TABLE IF NOT EXISTS wa_config (id INTEGER PRIMARY KEY AUTOINCREMENT, config_key TEXT UNIQUE, config_value TEXT, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP)`,
        `CREATE TABLE IF NOT EXISTS log_notifikasi_wa (id_log INTEGER PRIMARY KEY AUTOINCREMENT, id_transaksi TEXT, status_kirim TEXT DEFAULT 'pending', pesan_error TEXT, waktu_kirim DATETIME DEFAULT CURRENT_TIMESTAMP, jumlah_percobaan INTEGER DEFAULT 0, FOREIGN KEY (id_transaksi) REFERENCES transactions(id) ON DELETE CASCADE)`,
        `CREATE TABLE IF NOT EXISTS activity_log (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT, user_name TEXT, action TEXT, target TEXT, ip_address TEXT, detail TEXT, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP)`,

        // 8. SERVICE MODULE (SERVICE_ORDERS)
        `CREATE TABLE IF NOT EXISTS service_orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT, service_no TEXT UNIQUE, customer_id TEXT,
            customer_name TEXT, phone TEXT, machine_info TEXT, serial_no TEXT,
            complaint TEXT, condition_physic TEXT, diagnosis TEXT,
            labor_cost REAL DEFAULT 0, dp_amount REAL DEFAULT 0, total_cost REAL DEFAULT 0,
            status TEXT DEFAULT 'diterima', technician_id TEXT, warranty_end DATETIME,
            photo TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS service_spareparts (
            id INTEGER PRIMARY KEY AUTOINCREMENT, service_order_id INTEGER,
            name TEXT, qty INTEGER DEFAULT 1, price REAL DEFAULT 0, product_id TEXT
        )`,

        // 9. HR & PAYROLL MODULE
        `CREATE TABLE IF NOT EXISTS employees (
            id TEXT PRIMARY KEY, user_id TEXT, name TEXT, nik TEXT, phone TEXT,
            address TEXT, position TEXT, salary_type TEXT DEFAULT 'monthly',
            base_salary REAL DEFAULT 0, hourly_rate REAL DEFAULT 0, is_active INTEGER DEFAULT 1,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS attendance (
            id INTEGER PRIMARY KEY AUTOINCREMENT, employee_id TEXT, date DATE,
            clock_in DATETIME, clock_out DATETIME, work_hours REAL DEFAULT 0,
            notes TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS employee_loans (
            id TEXT PRIMARY KEY, employee_id TEXT, amount REAL, remaining_amount REAL,
            date DATE, description TEXT, status TEXT DEFAULT 'unpaid',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS salaries (
            id TEXT PRIMARY KEY, employee_id TEXT, period_month INTEGER, period_year INTEGER,
            base_processing_salary REAL DEFAULT 0, attendance_bonus REAL DEFAULT 0,
            overtime_pay REAL DEFAULT 0, loan_deduction REAL DEFAULT 0,
            other_deductions REAL DEFAULT 0, net_salary REAL DEFAULT 0,
            status TEXT DEFAULT 'draft', paid_at DATETIME,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,

        // 10. DESIGNER ASSIGNMENTS, SUPPLIERS, PURCHASES & STOCK MOVEMENTS
        `CREATE TABLE IF NOT EXISTS design_assignments (
            id INTEGER PRIMARY KEY AUTOINCREMENT, task_id TEXT, designer_id TEXT,
            status TEXT DEFAULT 'ditugaskan', started_at DATETIME,
            finished_at DATETIME, assigned_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            catatan TEXT, file_hasil_desain TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS suppliers (
            id TEXT PRIMARY KEY, name TEXT, contact_person TEXT, phone TEXT,
            address TEXT, notes TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS purchases (
            id TEXT PRIMARY KEY, invoice_no TEXT UNIQUE, supplier_id TEXT, supplier_name TEXT,
            date DATETIME, total_amount REAL DEFAULT 0, payment_status TEXT DEFAULT 'lunas',
            notes TEXT, user_id TEXT, created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS purchase_items (
            id INTEGER PRIMARY KEY AUTOINCREMENT, purchase_id TEXT, item_type TEXT,
            item_id TEXT, item_name TEXT, qty REAL DEFAULT 0, unit_cost REAL DEFAULT 0,
            subtotal REAL DEFAULT 0
        )`,
        `CREATE TABLE IF NOT EXISTS stock_movements (
            id INTEGER PRIMARY KEY AUTOINCREMENT, product_id TEXT, type TEXT,
            qty REAL, reference TEXT, notes TEXT,
            date DATETIME DEFAULT CURRENT_TIMESTAMP,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS material_movements (
            id INTEGER PRIMARY KEY AUTOINCREMENT, material_id TEXT, tipe TEXT,
            jumlah REAL, satuan TEXT, referensi TEXT, catatan TEXT,
            user_id TEXT,
            tanggal DATETIME DEFAULT CURRENT_TIMESTAMP,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )`,
        `CREATE TABLE IF NOT EXISTS fotocopy_prices (id TEXT PRIMARY KEY, paper TEXT, color TEXT, side TEXT, price REAL DEFAULT 0, label TEXT)`,
        `CREATE TABLE IF NOT EXISTS machines (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            code TEXT UNIQUE,
            category TEXT DEFAULT 'Fotocopy',
            brand TEXT DEFAULT 'Canon',
            model TEXT DEFAULT 'iR-ADV 4225',
            ip_address TEXT DEFAULT '100.100.30.50',
            port INTEGER DEFAULT 8000,
            protocol TEXT DEFAULT 'HTTP',
            status TEXT DEFAULT 'ready',
            is_active INTEGER DEFAULT 1,
            latency INTEGER DEFAULT 0,
            location TEXT DEFAULT 'Area Kasir & Fotocopy',
            counter_total INTEGER DEFAULT 0,
            counter_bw INTEGER DEFAULT 0,
            counter_color INTEGER DEFAULT 0,
            last_ping_at DATETIME,
            last_status_detail TEXT,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`
    ];

    for (const sql of schemas) {
        const tableName = sql.match(/IF NOT EXISTS (\w+)/)?.[1];
        await db.exec(sql);
        if (tableName) logInfo(`✅ Table checked/created: ${tableName}`);
    }

    // --- Seed Default Users (if empty) ---
    const [userRows] = await db.query('SELECT COUNT(*) as count FROM users');
    if (userRows[0].count === 0) {
        logInfo('🌱 Seeding default users in SQLite...');
        const bcrypt = require('bcryptjs');
        const defaultUsers = [
            ['u1', 'Admin Utama', 'admin', await bcrypt.hash('admin123', 10), 'admin'],
            ['u2', 'Kasir Depan', 'kasir', await bcrypt.hash('kasir123', 10), 'kasir'],
            ['u3', 'Operator Cetak', 'operator', await bcrypt.hash('operator123', 10), 'operator'],
            ['u4', 'Teknisi Abadi', 'teknisi', await bcrypt.hash('teknisi123', 10), 'teknisi'],
            ['des001', 'Desainer Pro', 'desainer', await bcrypt.hash('desainer123', 10), 'desainer']
        ];
        for (const u of defaultUsers) {
            await db.run(
                'INSERT OR IGNORE INTO users (id, name, username, password, role, is_active) VALUES (?, ?, ?, ?, ?, 1)',
                u
            );
        }
        logInfo('✅ Default users created in SQLite!');
    }

    // --- Seed Default Settings ---
    const defaultSettings = [
        ['tarif_desain_per_jam', '50000'],
        ['ppn_persen', '11'],
        ['tax_enabled', 'false'],
        ['tax_percentage', '11'],
        ['master_kategori_bahan', JSON.stringify(['digital', 'offset', 'atk', 'finishing'])],
        ['master_satuan_unit', JSON.stringify(['lembar', 'roll', 'm2', 'pcs', 'box'])]
    ];
    for (const [k, v] of defaultSettings) {
        await db.run('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)', [k, v]);
    }

    // --- Seed Fotocopy Prices (if empty) ---
    const [fcRows] = await db.query('SELECT COUNT(*) as count FROM fotocopy_prices');
    if (fcRows[0].count === 0) {
        logInfo('🌱 Seeding default fotocopy prices...');
        const fcValues = [
            ['fc1', 'HVS A4', 'bw', '1', 200, 'HVS A4 - B/W - 1 Sisi'],
            ['fc2', 'HVS A4', 'bw', '2', 350, 'HVS A4 - B/W - Bolak-balik'],
            ['fc3', 'HVS F4', 'bw', '1', 250, 'HVS F4 - B/W - 1 Sisi'],
            ['fc4', 'HVS F4', 'bw', '2', 400, 'HVS F4 - B/W - Bolak-balik'],
            ['fc5', 'HVS A3', 'bw', '1', 500, 'HVS A3 - B/W - 1 Sisi'],
            ['fc6', 'HVS A4', 'color', '1', 1500, 'HVS A4 - Warna - 1 Sisi']
        ];
        for (const v of fcValues) {
            await db.run('INSERT INTO fotocopy_prices (id, paper, color, side, price, label) VALUES (?, ?, ?, ?, ?, ?)', v);
        }
        logInfo('✅ Default fotocopy prices created!');
    }

    // --- Seed Machines (if empty) ---
    const [mRows] = await db.query('SELECT COUNT(*) as count FROM machines');
    if (mRows[0].count === 0) {
        logInfo('🌱 Seeding default printing machines in SQLite...');
        const defaultMachines = [
            ['msn-1', 'Canon IR Advance 4225', 'MSN-FC-01', 'Fotocopy', 'Canon', 'iR-ADV 4225', '100.100.30.50', 8000, 'HTTP', 'ready', 'Area Kasir & Fotocopy', 'Mesin fotocopy B/W & Scan multifungsi utama'],
            ['msn-2', 'Mesin Produksi Warna A3+', 'MSN-PROD-01', 'Produksi Warna A3+', 'Konica Minolta', 'bizhub PRO C1060L', '100.100.30.55', 9100, 'TCP', 'ready', 'Ruang Produksi Digital A3+', 'Cetak cepat kartu nama, brosur, poster A3+'],
            ['msn-3', 'Mesin Cetak Banner Outdoor 3.2m', 'MSN-OUT-01', 'Banner Outdoor', 'Flora', 'Starfire 3.2m', '100.100.30.60', 9100, 'TCP', 'ready', 'Workshop Belakang', 'Cetak spanduk flexi, baliho, banner outdoor'],
            ['msn-4', 'Mesin Cetak Indoor & X-Banner', 'MSN-IN-01', 'Banner Indoor', 'Epson', 'SureColor P-Series', '100.100.30.65', 9100, 'TCP', 'ready', 'Ruang Desain & Finishing', 'Cetak albatros indoor, stiker ritrama, x-banner']
        ];
        for (const m of defaultMachines) {
            await db.run('INSERT INTO machines (id, name, code, category, brand, model, ip_address, port, protocol, status, location, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)', m);
        }
        logInfo('✅ Default printing machines created in SQLite!');
    }
}

/**
 * AUTO-PATCH KOLOM UNTUK SQLITE (Explicit Typed + Constant-Default Safe)
 */
async function patchUnifiedColumnsSQLite(db) {
    const patches = [
        {
            table: 'customers',
            columns: [
                { name: 'total_trx', type: 'INTEGER DEFAULT 0' },
                { name: 'total_spend', type: 'REAL DEFAULT 0' }
            ]
        },
        {
            table: 'transactions',
            columns: [
                { name: 'customer_wa', type: 'TEXT DEFAULT NULL' },
                { name: 'tax_amount', type: 'REAL DEFAULT 0' },
                { name: 'notes', type: 'TEXT DEFAULT NULL' },
                { name: 'shift_id', type: 'TEXT DEFAULT NULL' },
                { name: 'dp_task_id', type: 'TEXT DEFAULT NULL' },
                { name: 'spk_id', type: 'TEXT DEFAULT NULL' }
            ]
        },
        {
            table: 'transaction_details',
            columns: [
                { name: 'note', type: 'TEXT DEFAULT NULL' }
            ]
        },
        {
            table: 'products',
            columns: [
                { name: 'material_id', type: 'TEXT DEFAULT NULL' },
                { name: 'material_qty', type: 'REAL DEFAULT 1.0' },
                { name: 'is_deleted', type: 'INTEGER NOT NULL DEFAULT 0' },
                { name: 'type', type: "TEXT DEFAULT 'barang'" },
                { name: 'updated_at', type: 'DATETIME DEFAULT NULL', backfill: 'UPDATE products SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL' }
            ]
        },
        {
            table: 'dp_tasks',
            columns: [
                { name: 'customerName', type: 'TEXT DEFAULT NULL' },
                { name: 'customerId', type: 'TEXT DEFAULT NULL' },
                { name: 'dimensions_w', type: 'REAL DEFAULT 0' },
                { name: 'dimensions_h', type: 'REAL DEFAULT 0' },
                { name: 'dp_amount', type: 'REAL DEFAULT 0' },
                { name: 'pesan_desainer', type: 'TEXT DEFAULT NULL' },
                { name: 'denda_batal', type: 'REAL DEFAULT 0' },
                { name: 'started_at', type: 'DATETIME DEFAULT NULL' },
                { name: 'finished_at', type: 'DATETIME DEFAULT NULL' }
            ]
        },
        {
            table: 'materials',
            columns: [
                { name: 'is_active', type: 'INTEGER DEFAULT 1' },
                { name: 'harga_modal', type: 'REAL DEFAULT 0' },
                { name: 'harga_jual', type: 'REAL DEFAULT 0' },
                { name: 'lokasi_rak', type: 'TEXT DEFAULT NULL' },
                { name: 'supplier_id', type: 'TEXT DEFAULT NULL' },
                { name: 'created_at', type: 'DATETIME DEFAULT NULL', backfill: 'UPDATE materials SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL' },
                { name: 'updated_at', type: 'DATETIME DEFAULT NULL', backfill: (cols) => (cols.includes('created_at') ? 'UPDATE materials SET updated_at = COALESCE(created_at, CURRENT_TIMESTAMP) WHERE updated_at IS NULL' : 'UPDATE materials SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL') }
            ]
        },
        {
            table: 'order_items',
            columns: [
                { name: 'design_cost', type: 'REAL NOT NULL DEFAULT 0' }
            ]
        },
        {
            table: 'orders',
            columns: [
                { name: 'created_at', type: 'DATETIME DEFAULT NULL', backfill: 'UPDATE orders SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL' },
                { name: 'updated_at', type: 'DATETIME DEFAULT NULL', backfill: (cols) => (cols.includes('created_at') ? 'UPDATE orders SET updated_at = COALESCE(created_at, CURRENT_TIMESTAMP) WHERE updated_at IS NULL' : 'UPDATE orders SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL') }
            ]
        },
        {
            table: 'service_orders',
            columns: [
                { name: 'dp_amount', type: 'REAL DEFAULT 0' },
                { name: 'created_at', type: 'DATETIME DEFAULT NULL', backfill: 'UPDATE service_orders SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL' },
                { name: 'updated_at', type: 'DATETIME DEFAULT NULL', backfill: (cols) => (cols.includes('created_at') ? 'UPDATE service_orders SET updated_at = COALESCE(created_at, CURRENT_TIMESTAMP) WHERE updated_at IS NULL' : 'UPDATE service_orders SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL') }
            ]
        },
        {
            table: 'service_spareparts',
            columns: [
                { name: 'product_id', type: 'TEXT DEFAULT NULL' }
            ]
        },
        {
            table: 'spk',
            columns: [
                { name: 'kategori', type: 'TEXT DEFAULT NULL' },
                { name: 'customer_phone', type: 'TEXT DEFAULT NULL' },
                { name: 'customer_company', type: 'TEXT DEFAULT NULL' },
                { name: 'specs_material', type: 'TEXT DEFAULT NULL' },
                { name: 'specs_finishing', type: 'TEXT DEFAULT NULL' },
                { name: 'specs_notes', type: 'TEXT DEFAULT NULL' },
                { name: 'biaya_cetak', type: 'REAL DEFAULT 0' },
                { name: 'biaya_material', type: 'REAL DEFAULT 0' },
                { name: 'biaya_finishing', type: 'REAL DEFAULT 0' },
                { name: 'biaya_desain', type: 'REAL DEFAULT 0' },
                { name: 'biaya_lainnya', type: 'REAL DEFAULT 0' },
                { name: 'created_by', type: 'TEXT DEFAULT NULL' },
                { name: 'completed_at', type: 'DATETIME DEFAULT NULL' },
                { name: 'offset_order_id', type: 'TEXT DEFAULT NULL' },
                { name: 'created_at', type: 'DATETIME DEFAULT NULL', backfill: 'UPDATE spk SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL' },
                { name: 'updated_at', type: 'DATETIME DEFAULT NULL', backfill: (cols) => (cols.includes('created_at') ? 'UPDATE spk SET updated_at = COALESCE(created_at, CURRENT_TIMESTAMP) WHERE updated_at IS NULL' : 'UPDATE spk SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL') }
            ]
        },
        {
            table: 'spk_logs',
            columns: [
                { name: 'old_value', type: 'TEXT DEFAULT NULL' },
                { name: 'new_value', type: 'TEXT DEFAULT NULL' }
            ]
        },
        {
            table: 'spk_payments',
            columns: [
                { name: 'bank_ref', type: 'TEXT DEFAULT NULL' },
                { name: 'paid_by', type: 'TEXT DEFAULT NULL' },
                { name: 'status', type: "TEXT NOT NULL DEFAULT 'Berhasil'" }
            ]
        },
        {
            table: 'spk_handovers',
            columns: [
                { name: 'received_by_name', type: 'TEXT DEFAULT NULL' },
                { name: 'received_by_phone', type: 'TEXT DEFAULT NULL' },
                { name: 'signature_data', type: 'TEXT DEFAULT NULL' },
                { name: 'photo_evidence', type: 'TEXT DEFAULT NULL' },
                { name: 'notes', type: 'TEXT DEFAULT NULL' },
                { name: 'handed_by', type: 'TEXT DEFAULT NULL' }
            ]
        },
        {
            table: 'stock_movements',
            columns: [
                { name: 'date', type: 'DATETIME DEFAULT NULL' },
                { name: 'created_at', type: 'DATETIME DEFAULT NULL' }
            ]
        },
        {
            table: 'material_movements',
            columns: [
                { name: 'tanggal', type: 'DATETIME DEFAULT NULL' },
                { name: 'created_at', type: 'DATETIME DEFAULT NULL' }
            ]
        },
        {
            table: 'suppliers',
            columns: [
                { name: 'created_at', type: 'DATETIME DEFAULT NULL', backfill: 'UPDATE suppliers SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL' },
                { name: 'updated_at', type: 'DATETIME DEFAULT NULL', backfill: (cols) => (cols.includes('created_at') ? 'UPDATE suppliers SET updated_at = COALESCE(created_at, CURRENT_TIMESTAMP) WHERE updated_at IS NULL' : 'UPDATE suppliers SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL') }
            ]
        },
        {
            table: 'purchases',
            columns: [
                { name: 'created_at', type: 'DATETIME DEFAULT NULL', backfill: 'UPDATE purchases SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL' },
                { name: 'updated_at', type: 'DATETIME DEFAULT NULL', backfill: (cols) => (cols.includes('created_at') ? 'UPDATE purchases SET updated_at = COALESCE(created_at, CURRENT_TIMESTAMP) WHERE updated_at IS NULL' : 'UPDATE purchases SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL') }
            ]
        },
        {
            table: 'design_assignments',
            columns: [
                { name: 'file_hasil_desain', type: 'TEXT DEFAULT NULL' },
                { name: 'created_at', type: 'DATETIME DEFAULT NULL', backfill: 'UPDATE design_assignments SET created_at = CURRENT_TIMESTAMP WHERE created_at IS NULL' },
                { name: 'updated_at', type: 'DATETIME DEFAULT NULL', backfill: (cols) => (cols.includes('created_at') ? 'UPDATE design_assignments SET updated_at = COALESCE(created_at, CURRENT_TIMESTAMP) WHERE updated_at IS NULL' : 'UPDATE design_assignments SET updated_at = CURRENT_TIMESTAMP WHERE updated_at IS NULL') }
            ]
        }
    ];

    for (const patch of patches) {
        const tableInfo = await db.all(`PRAGMA table_info(${patch.table})`);
        if (tableInfo.length === 0) continue;
        const existing = tableInfo.map((c) => c.name);

        for (const col of patch.columns) {
            if (!existing.includes(col.name)) {
                logInfo(`➕ Patching ${patch.table}: Adding ${col.name}...`);
                await db.exec(`ALTER TABLE ${patch.table} ADD COLUMN ${col.name} ${col.type}`);
                existing.push(col.name);
                if (col.backfill) {
                    const backfillSql = typeof col.backfill === 'function' ? col.backfill(existing) : col.backfill;
                    if (backfillSql) {
                        await db.exec(backfillSql);
                    }
                }
            }
        }
    }

    // Symmetric timestamp backfills for legacy SQLite databases
    const smCols = (await db.all('PRAGMA table_info(stock_movements)')).map((c) => c.name);
    if (smCols.includes('date') && smCols.includes('created_at')) {
        await db.exec('UPDATE stock_movements SET date = COALESCE(created_at, CURRENT_TIMESTAMP) WHERE date IS NULL');
        await db.exec('UPDATE stock_movements SET created_at = COALESCE(date, CURRENT_TIMESTAMP) WHERE created_at IS NULL');
    }

    const mmCols = (await db.all('PRAGMA table_info(material_movements)')).map((c) => c.name);
    if (mmCols.includes('tanggal') && mmCols.includes('created_at')) {
        await db.exec('UPDATE material_movements SET tanggal = COALESCE(created_at, CURRENT_TIMESTAMP) WHERE tanggal IS NULL');
        await db.exec('UPDATE material_movements SET created_at = COALESCE(tanggal, CURRENT_TIMESTAMP) WHERE created_at IS NULL');
    }

    const hoCols = (await db.all('PRAGMA table_info(spk_handovers)')).map((c) => c.name);
    if (hoCols.includes('received_by') && hoCols.includes('received_by_name')) {
        await db.exec('UPDATE spk_handovers SET received_by_name = COALESCE(received_by_name, received_by) WHERE received_by_name IS NULL');
    }
    if (hoCols.includes('handover_by') && hoCols.includes('handed_by')) {
        await db.exec('UPDATE spk_handovers SET handed_by = COALESCE(handed_by, handover_by) WHERE handed_by IS NULL');
    }
    if (hoCols.includes('photo') && hoCols.includes('photo_evidence')) {
        await db.exec('UPDATE spk_handovers SET photo_evidence = COALESCE(photo_evidence, photo) WHERE photo_evidence IS NULL');
    }
}

/**
 * AUTO-PATCH KOLOM UNTUK MYSQL (PRODUCTION)
 */
async function patchUnifiedColumnsMySQL(db) {
    const conn = typeof db.getConnection === 'function' ? await db.getConnection() : db;
    try {
        const patches = [
            {
                table: 'customers',
                columns: [
                    { name: 'total_trx', type: 'INT DEFAULT 0' },
                    { name: 'total_spend', type: 'DECIMAL(15,2) DEFAULT 0' }
                ]
            },
            {
                table: 'transactions',
                columns: [
                    { name: 'customer_wa', type: 'VARCHAR(20) DEFAULT NULL' },
                    { name: 'tax_amount', type: 'DECIMAL(15,2) DEFAULT 0' },
                    { name: 'notes', type: 'TEXT DEFAULT NULL' },
                    { name: 'shift_id', type: 'VARCHAR(50) DEFAULT NULL' },
                    { name: 'dp_task_id', type: 'VARCHAR(50) DEFAULT NULL' },
                    { name: 'spk_id', type: 'VARCHAR(50) DEFAULT NULL' }
                ]
            },
            {
                table: 'transaction_details',
                columns: [
                    { name: 'note', type: 'TEXT DEFAULT NULL' }
                ]
            },
            {
                table: 'products',
                columns: [
                    { name: 'material_id', type: 'VARCHAR(50) DEFAULT NULL' },
                    { name: 'material_qty', type: 'DECIMAL(10,2) DEFAULT 1.00' },
                    { name: 'is_deleted', type: 'TINYINT(1) NOT NULL DEFAULT 0' },
                    { name: 'type', type: "VARCHAR(20) DEFAULT 'barang'" },
                    { name: 'updated_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' }
                ]
            },
            {
                table: 'dp_tasks',
                columns: [
                    { name: 'customerName', type: 'VARCHAR(100) DEFAULT NULL' },
                    { name: 'customerId', type: 'VARCHAR(50) DEFAULT NULL' },
                    { name: 'dimensions_w', type: 'DECIMAL(10,2) DEFAULT 0' },
                    { name: 'dimensions_h', type: 'DECIMAL(10,2) DEFAULT 0' },
                    { name: 'dp_amount', type: 'DECIMAL(15,2) DEFAULT 0' },
                    { name: 'pesan_desainer', type: 'TEXT DEFAULT NULL' },
                    { name: 'denda_batal', type: 'DECIMAL(15,2) DEFAULT 0' },
                    { name: 'started_at', type: 'DATETIME DEFAULT NULL' },
                    { name: 'finished_at', type: 'DATETIME DEFAULT NULL' }
                ]
            },
            {
                table: 'materials',
                columns: [
                    { name: 'is_active', type: 'TINYINT(1) DEFAULT 1' },
                    { name: 'harga_modal', type: 'DECIMAL(15,2) DEFAULT 0' },
                    { name: 'harga_jual', type: 'DECIMAL(15,2) DEFAULT 0' },
                    { name: 'lokasi_rak', type: 'VARCHAR(100) DEFAULT NULL' },
                    { name: 'supplier_id', type: 'VARCHAR(50) DEFAULT NULL' },
                    { name: 'created_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP' },
                    { name: 'updated_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' }
                ]
            },
            {
                table: 'order_items',
                columns: [
                    { name: 'design_cost', type: 'DECIMAL(12,2) NOT NULL DEFAULT 0' }
                ]
            },
            {
                table: 'orders',
                columns: [
                    { name: 'created_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP' },
                    { name: 'updated_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' }
                ]
            },
            {
                table: 'service_orders',
                columns: [
                    { name: 'dp_amount', type: 'DECIMAL(15,2) DEFAULT 0 AFTER labor_cost' },
                    { name: 'created_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP' },
                    { name: 'updated_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' }
                ]
            },
            {
                table: 'service_spareparts',
                columns: [
                    { name: 'product_id', type: 'VARCHAR(50) DEFAULT NULL' }
                ]
            },
            {
                table: 'spk',
                columns: [
                    { name: 'kategori', type: 'VARCHAR(50) DEFAULT NULL' },
                    { name: 'customer_phone', type: 'VARCHAR(20) DEFAULT NULL' },
                    { name: 'customer_company', type: 'VARCHAR(100) DEFAULT NULL' },
                    { name: 'specs_material', type: 'TEXT DEFAULT NULL' },
                    { name: 'specs_finishing', type: 'TEXT DEFAULT NULL' },
                    { name: 'specs_notes', type: 'TEXT DEFAULT NULL' },
                    { name: 'biaya_cetak', type: 'DECIMAL(15,2) DEFAULT 0' },
                    { name: 'biaya_material', type: 'DECIMAL(15,2) DEFAULT 0' },
                    { name: 'biaya_finishing', type: 'DECIMAL(15,2) DEFAULT 0' },
                    { name: 'biaya_desain', type: 'DECIMAL(15,2) DEFAULT 0' },
                    { name: 'biaya_lainnya', type: 'DECIMAL(15,2) DEFAULT 0' },
                    { name: 'created_by', type: 'VARCHAR(50) DEFAULT NULL' },
                    { name: 'completed_at', type: 'DATETIME DEFAULT NULL' },
                    { name: 'offset_order_id', type: 'VARCHAR(50) DEFAULT NULL' },
                    { name: 'created_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP' },
                    { name: 'updated_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' }
                ]
            },
            {
                table: 'spk_logs',
                columns: [
                    { name: 'old_value', type: 'VARCHAR(100) DEFAULT NULL' },
                    { name: 'new_value', type: 'VARCHAR(100) DEFAULT NULL' }
                ]
            },
            {
                table: 'spk_payments',
                columns: [
                    { name: 'bank_ref', type: 'VARCHAR(100) DEFAULT NULL' },
                    { name: 'paid_by', type: 'VARCHAR(100) DEFAULT NULL' },
                    { name: 'status', type: "VARCHAR(30) NOT NULL DEFAULT 'Berhasil'" }
                ]
            },
            {
                table: 'spk_handovers',
                columns: [
                    { name: 'received_by_name', type: 'VARCHAR(150) DEFAULT NULL' },
                    { name: 'received_by_phone', type: 'VARCHAR(30) DEFAULT NULL' },
                    { name: 'signature_data', type: 'LONGTEXT' },
                    { name: 'photo_evidence', type: 'TEXT' },
                    { name: 'notes', type: 'TEXT' },
                    { name: 'handed_by', type: 'VARCHAR(50) DEFAULT NULL' }
                ]
            },
            {
                table: 'stock_movements',
                columns: [
                    { name: 'date', type: 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP' },
                    { name: 'created_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP' }
                ]
            },
            {
                table: 'material_movements',
                columns: [
                    { name: 'tanggal', type: 'DATETIME NULL DEFAULT CURRENT_TIMESTAMP' },
                    { name: 'created_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP' }
                ]
            },
            {
                table: 'suppliers',
                columns: [
                    { name: 'created_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP' },
                    { name: 'updated_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' }
                ]
            },
            {
                table: 'purchases',
                columns: [
                    { name: 'created_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP' },
                    { name: 'updated_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' }
                ]
            },
            {
                table: 'design_assignments',
                columns: [
                    { name: 'file_hasil_desain', type: 'TEXT DEFAULT NULL' },
                    { name: 'created_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP' },
                    { name: 'updated_at', type: 'TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP' }
                ]
            }
        ];

        for (const patch of patches) {
            const [tables] = await conn.query('SHOW TABLES LIKE ?', [patch.table]);
            if (tables.length === 0) continue;

            const [columns] = await conn.query(`SHOW COLUMNS FROM \`${patch.table}\``);
            const existing = columns.map((c) => c.Field);

            // Ensure service_orders.id is AUTO_INCREMENT
            if (patch.table === 'service_orders') {
                const idCol = columns.find((c) => c.Field === 'id');
                if (idCol && !idCol.Extra.toLowerCase().includes('auto_increment')) {
                    logInfo('➕ [MySQL] Fixing service_orders.id: Adding AUTO_INCREMENT...');
                    try {
                        await conn.query('ALTER TABLE `service_spareparts` DROP FOREIGN KEY `service_spareparts_ibfk_1`');
                    } catch (fkDropErr) {
                        console.warn(`⚠️ [MySQL] Warning dropping FK constraint: ${fkDropErr.message}`);
                    }
                    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
                    await conn.query('ALTER TABLE `service_orders` MODIFY `id` INT AUTO_INCREMENT');
                    try {
                        await conn.query('ALTER TABLE `service_spareparts` MODIFY `service_order_id` INT');
                    } catch (spareErr) {
                        console.warn(`⚠️ [MySQL] Warning fixing service_spareparts.service_order_id: ${spareErr.message}`);
                    }
                    await conn.query('SET FOREIGN_KEY_CHECKS = 1');
                    try {
                        await conn.query('ALTER TABLE `service_spareparts` ADD CONSTRAINT `service_spareparts_ibfk_1` FOREIGN KEY (`service_order_id`) REFERENCES `service_orders` (`id`) ON DELETE CASCADE');
                    } catch (fkAddErr) {
                        console.warn(`⚠️ [MySQL] Warning re-adding FK constraint: ${fkAddErr.message}`);
                    }
                }
            }

            for (const col of patch.columns) {
                if (!existing.includes(col.name)) {
                    logInfo(`➕ [MySQL] Patching ${patch.table}: Adding ${col.name}...`);
                    await conn.query(`ALTER TABLE \`${patch.table}\` ADD COLUMN \`${col.name}\` ${col.type}`);
                    existing.push(col.name);
                }
            }
        }

        // Symmetric timestamp & handover backfills
        await conn.query('UPDATE `stock_movements` SET `date` = COALESCE(`created_at`, CURRENT_TIMESTAMP) WHERE `date` IS NULL');
        await conn.query('UPDATE `stock_movements` SET `created_at` = COALESCE(`date`, CURRENT_TIMESTAMP) WHERE `created_at` IS NULL');
        await conn.query('UPDATE `material_movements` SET `tanggal` = COALESCE(`created_at`, CURRENT_TIMESTAMP) WHERE `tanggal` IS NULL');
        await conn.query('UPDATE `material_movements` SET `created_at` = COALESCE(`tanggal`, CURRENT_TIMESTAMP) WHERE `created_at` IS NULL');
    } finally {
        if (typeof db.getConnection === 'function') conn.release();
    }
}

/**
 * STRUKTUR TABEL UNTUK MYSQL (PRODUCTION)
 */
async function ensureUnifiedTablesMySQL(db) {
    const schemas = [
        `CREATE TABLE IF NOT EXISTS users (id VARCHAR(50) PRIMARY KEY, name VARCHAR(100), username VARCHAR(50) UNIQUE, password VARCHAR(255), role VARCHAR(50), is_active TINYINT(1) DEFAULT 1, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS customers (id VARCHAR(50) PRIMARY KEY, name VARCHAR(100), phone VARCHAR(20), address TEXT, type VARCHAR(50) DEFAULT 'walkin', company VARCHAR(100), total_trx INT DEFAULT 0, total_spend DECIMAL(15,2) DEFAULT 0, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS categories (id VARCHAR(50) PRIMARY KEY, name VARCHAR(100), type VARCHAR(50), emoji VARCHAR(10)) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS products (id VARCHAR(50) PRIMARY KEY, code VARCHAR(50) UNIQUE, name VARCHAR(200), category_id VARCHAR(50), buy_price DECIMAL(15,2) DEFAULT 0, sell_price DECIMAL(15,2) DEFAULT 0, stock DECIMAL(10,2) DEFAULT 0, min_stock DECIMAL(10,2) DEFAULT 0, unit VARCHAR(20) DEFAULT 'pcs', type VARCHAR(20) DEFAULT 'barang', emoji VARCHAR(10), image TEXT, material_id VARCHAR(50) DEFAULT NULL, material_qty DECIMAL(10,2) DEFAULT 1.00, is_deleted TINYINT(1) NOT NULL DEFAULT 0, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB`,

        `CREATE TABLE IF NOT EXISTS cashier_shifts (id VARCHAR(50) PRIMARY KEY, user_id VARCHAR(50) NOT NULL, user_name VARCHAR(100) DEFAULT NULL, opening_cash DECIMAL(15,2) NOT NULL DEFAULT 0, closing_cash DECIMAL(15,2) DEFAULT NULL, expected_cash DECIMAL(15,2) DEFAULT NULL, discrepancy DECIMAL(15,2) DEFAULT NULL, status VARCHAR(20) NOT NULL DEFAULT 'open', notes TEXT DEFAULT NULL, opened_at DATETIME DEFAULT CURRENT_TIMESTAMP, closed_at DATETIME DEFAULT NULL) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS transactions (id VARCHAR(50) PRIMARY KEY, invoice_no VARCHAR(50) UNIQUE, date DATETIME, customer_id VARCHAR(50), customer_name VARCHAR(100), user_id VARCHAR(50), user_name VARCHAR(100), type VARCHAR(50), subtotal DECIMAL(15,2), discount DECIMAL(15,2), total DECIMAL(15,2), paid DECIMAL(15,2), change_amount DECIMAL(15,2), payment_type VARCHAR(50), tax_amount DECIMAL(15,2) DEFAULT 0, status VARCHAR(50) DEFAULT 'unpaid', notes TEXT, customer_wa VARCHAR(20), shift_id VARCHAR(50) DEFAULT NULL, dp_task_id VARCHAR(50) DEFAULT NULL, spk_id VARCHAR(50) DEFAULT NULL) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS transaction_details (id VARCHAR(50) PRIMARY KEY, transaction_id VARCHAR(50), product_id VARCHAR(50), name VARCHAR(200), qty DECIMAL(10,2), price DECIMAL(15,2), subtotal DECIMAL(15,2), discount DECIMAL(15,2), note TEXT DEFAULT NULL) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS cash_flow (id VARCHAR(50) PRIMARY KEY, date DATE, type VARCHAR(20), category VARCHAR(100), amount DECIMAL(15,2), description TEXT, reference_id VARCHAR(50), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS expenses (id VARCHAR(50) PRIMARY KEY, kategori VARCHAR(80) NOT NULL, nominal INT NOT NULL DEFAULT 0, tanggal DATE NOT NULL, keterangan TEXT, bukti_foto VARCHAR(500) NULL, requested_by VARCHAR(50) NULL, status_approval ENUM('pending','approved','rejected') NOT NULL DEFAULT 'pending', approved_by VARCHAR(50) NULL, approved_at DATETIME NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS handovers (id INT AUTO_INCREMENT PRIMARY KEY, transaction_id VARCHAR(50) NOT NULL, invoice_no VARCHAR(50) DEFAULT NULL, customer_name VARCHAR(100) DEFAULT NULL, receiver_name VARCHAR(100) DEFAULT NULL, receiver_phone VARCHAR(20) DEFAULT NULL, notes TEXT, handover_date DATETIME DEFAULT CURRENT_TIMESTAMP, handover_by VARCHAR(50) DEFAULT NULL) ENGINE=InnoDB`,

        `CREATE TABLE IF NOT EXISTS dp_tasks (
            id VARCHAR(50) PRIMARY KEY, status VARCHAR(50) DEFAULT 'menunggu_desain',
            customerName VARCHAR(100), customerId VARCHAR(50), title VARCHAR(200),
            material_id VARCHAR(50), material_name VARCHAR(100),
            dimensions_w DECIMAL(10,2) DEFAULT 0, dimensions_h DECIMAL(10,2) DEFAULT 0,
            material_price DECIMAL(15,2) DEFAULT 0, design_price DECIMAL(15,2) DEFAULT 0,
            priority VARCHAR(20) DEFAULT 'normal', pesan_desainer TEXT,
            type VARCHAR(50) DEFAULT 'digital', qty INT DEFAULT 1,
            dp_amount DECIMAL(15,2) DEFAULT 0, is_paid TINYINT(1) DEFAULT 0,
            file_url TEXT, designer_id VARCHAR(50), designer_name VARCHAR(100),
            operator_id VARCHAR(50), operator_name VARCHAR(100), denda_batal DECIMAL(15,2) DEFAULT 0,
            started_at DATETIME DEFAULT NULL, finished_at DATETIME DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB`,

        `CREATE TABLE IF NOT EXISTS orders (id VARCHAR(50) PRIMARY KEY, order_number VARCHAR(50) UNIQUE, customer_id VARCHAR(50), customer_name VARCHAR(100), user_id VARCHAR(50), total_harga DECIMAL(15,2), status_pembayaran VARCHAR(50) DEFAULT 'belum_bayar', dp_amount DECIMAL(15,2), remaining DECIMAL(15,2), metode_pembayaran VARCHAR(50), deadline DATE, catatan TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS order_items (id VARCHAR(50) PRIMARY KEY, order_id VARCHAR(50), layanan VARCHAR(100), nama_item VARCHAR(200), material_id VARCHAR(50), ukuran_p DECIMAL(10,2), ukuran_l DECIMAL(10,2), luas_total DECIMAL(10,2), quantity INT, harga_satuan DECIMAL(15,2), design_cost DECIMAL(12,2) NOT NULL DEFAULT 0, subtotal DECIMAL(15,2), file_desain TEXT, catatan TEXT) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS materials (id VARCHAR(50) PRIMARY KEY, barcode VARCHAR(50), nama_bahan VARCHAR(200), kategori VARCHAR(100), satuan VARCHAR(20), harga_modal DECIMAL(15,2) DEFAULT 0, harga_jual DECIMAL(15,2) DEFAULT 0, stok_saat_ini DECIMAL(10,2) DEFAULT 0, stok_minimum DECIMAL(10,2) DEFAULT 0, lokasi_rak VARCHAR(100) DEFAULT NULL, supplier_id VARCHAR(50) DEFAULT NULL, is_active TINYINT(1) DEFAULT 1, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS design_logs (id INT AUTO_INCREMENT PRIMARY KEY, order_item_id VARCHAR(50), technician_id VARCHAR(50), start_time DATETIME, end_time DATETIME, total_durasi_menit INT, tarif_per_jam DECIMAL(15,2) DEFAULT 50000, total_biaya_desain DECIMAL(15,2), catatan TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS production_status (id INT AUTO_INCREMENT PRIMARY KEY, order_item_id VARCHAR(50) UNIQUE, status VARCHAR(50) DEFAULT 'menunggu', catatan_teknis TEXT, link_file_desain TEXT, foto_sebelum TEXT, foto_sesudah TEXT, operator_id VARCHAR(50), updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB`,

        `CREATE TABLE IF NOT EXISTS spk (
            id VARCHAR(50) PRIMARY KEY, spk_number VARCHAR(50) UNIQUE, customer_id VARCHAR(50), customer_name VARCHAR(100),
            customer_phone VARCHAR(20), customer_company VARCHAR(100),
            product_name VARCHAR(200), product_qty INT, product_unit VARCHAR(20), kategori VARCHAR(50),
            specs_material TEXT, specs_finishing TEXT, specs_notes TEXT,
            biaya_cetak DECIMAL(15,2) DEFAULT 0, biaya_material DECIMAL(15,2) DEFAULT 0, biaya_finishing DECIMAL(15,2) DEFAULT 0,
            biaya_desain DECIMAL(15,2) DEFAULT 0, biaya_lainnya DECIMAL(15,2) DEFAULT 0,
            total_biaya DECIMAL(15,2), dp_amount DECIMAL(15,2), sisa_tagihan DECIMAL(15,2),
            status VARCHAR(50) DEFAULT 'Menunggu Antrian', priority VARCHAR(20) DEFAULT 'Normal',
            assigned_to VARCHAR(50), created_by VARCHAR(50), deadline DATETIME, completed_at DATETIME,
            offset_order_id VARCHAR(50) DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS spk_payments (id INT AUTO_INCREMENT PRIMARY KEY, spk_id VARCHAR(50), payment_type VARCHAR(50), method VARCHAR(50), amount DECIMAL(15,2), bank_ref VARCHAR(100), paid_by VARCHAR(100), status VARCHAR(30) NOT NULL DEFAULT 'Berhasil', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS spk_logs (id INT AUTO_INCREMENT PRIMARY KEY, spk_id VARCHAR(50), user_id VARCHAR(50), action VARCHAR(100), description TEXT, old_value VARCHAR(100) DEFAULT NULL, new_value VARCHAR(100) DEFAULT NULL, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS spk_handovers (id INT AUTO_INCREMENT PRIMARY KEY, spk_id VARCHAR(50), received_by_name VARCHAR(150), received_by_phone VARCHAR(30), signature_data LONGTEXT, photo_evidence TEXT, notes TEXT, handed_by VARCHAR(50), handover_by VARCHAR(100), received_by VARCHAR(100), \`condition\` TEXT, photo TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,

        `CREATE TABLE IF NOT EXISTS settings (id INT AUTO_INCREMENT PRIMARY KEY, \`key\` VARCHAR(100) UNIQUE, value TEXT) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS wa_config (id INT AUTO_INCREMENT PRIMARY KEY, config_key VARCHAR(100) UNIQUE, config_value TEXT, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS log_notifikasi_wa (id_log INT AUTO_INCREMENT PRIMARY KEY, id_transaksi VARCHAR(50), status_kirim ENUM('pending', 'sent', 'failed') DEFAULT 'pending', pesan_error TEXT, waktu_kirim DATETIME DEFAULT CURRENT_TIMESTAMP, jumlah_percobaan INT DEFAULT 0, KEY idx_lnw_trx (id_transaksi), CONSTRAINT fk_lnw_trx FOREIGN KEY (id_transaksi) REFERENCES transactions(id) ON DELETE CASCADE) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS activity_log (id INT AUTO_INCREMENT PRIMARY KEY, user_id VARCHAR(50), user_name VARCHAR(100), action VARCHAR(100), target VARCHAR(100), ip_address VARCHAR(45), detail TEXT, timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,

        `CREATE TABLE IF NOT EXISTS service_orders (
            id INT AUTO_INCREMENT PRIMARY KEY, service_no VARCHAR(50) UNIQUE, customer_id VARCHAR(50),
            customer_name VARCHAR(100), phone VARCHAR(20), machine_info TEXT, serial_no VARCHAR(100),
            complaint TEXT, condition_physic TEXT, diagnosis TEXT,
            labor_cost DECIMAL(15,2) DEFAULT 0, dp_amount DECIMAL(15,2) DEFAULT 0, total_cost DECIMAL(15,2) DEFAULT 0,
            status VARCHAR(50) DEFAULT 'diterima', technician_id VARCHAR(50), warranty_end DATETIME,
            photo TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS service_spareparts (id INT AUTO_INCREMENT PRIMARY KEY, service_order_id INT, name VARCHAR(200), qty INT DEFAULT 1, price DECIMAL(15,2) DEFAULT 0, product_id VARCHAR(50)) ENGINE=InnoDB`,

        `CREATE TABLE IF NOT EXISTS employees (
            id VARCHAR(50) PRIMARY KEY, user_id VARCHAR(50), name VARCHAR(100), nik VARCHAR(50), phone VARCHAR(20),
            address TEXT, position VARCHAR(100), salary_type VARCHAR(50) DEFAULT 'monthly',
            base_salary DECIMAL(15,2) DEFAULT 0, hourly_rate DECIMAL(15,2) DEFAULT 0, is_active TINYINT(1) DEFAULT 1,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS salaries (
            id VARCHAR(50) PRIMARY KEY, employee_id VARCHAR(50), period_month INT, period_year INT,
            base_processing_salary DECIMAL(15,2) DEFAULT 0, attendance_bonus DECIMAL(15,2) DEFAULT 0,
            overtime_pay DECIMAL(15,2) DEFAULT 0, loan_deduction DECIMAL(15,2) DEFAULT 0,
            other_deductions DECIMAL(15,2) DEFAULT 0, net_salary DECIMAL(15,2) DEFAULT 0,
            status VARCHAR(50) DEFAULT 'draft', paid_at DATETIME,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB`,

        `CREATE TABLE IF NOT EXISTS print_orders (
            id VARCHAR(50) PRIMARY KEY, order_no VARCHAR(50) UNIQUE, customer_id VARCHAR(50), customer_name VARCHAR(100),
            type VARCHAR(50), description TEXT, specs TEXT, qty INT, unit VARCHAR(20),
            total_price DECIMAL(15,2) DEFAULT 0, dp_amount DECIMAL(15,2) DEFAULT 0, remaining DECIMAL(15,2) DEFAULT 0,
            shipping_cost DECIMAL(15,2) DEFAULT 0, deadline DATETIME, status VARCHAR(50) DEFAULT 'pending', notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS digital_printing (id VARCHAR(50) PRIMARY KEY, name VARCHAR(100), price DECIMAL(15,2) DEFAULT 0, unit VARCHAR(20), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS offset_printing (id VARCHAR(50) PRIMARY KEY, name VARCHAR(100), price DECIMAL(15,2) DEFAULT 0, unit VARCHAR(20), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS offset_products (id VARCHAR(50) PRIMARY KEY, nama_produk VARCHAR(200), deskripsi_singkat TEXT, harga_base DECIMAL(15,2) DEFAULT 0, satuan VARCHAR(20), is_best_seller TINYINT(1) DEFAULT 0, image_url TEXT) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS product_options (id VARCHAR(50) PRIMARY KEY, product_id VARCHAR(50) NOT NULL, kategori_opsi ENUM('Ukuran', 'Rangkap', 'Finishing', 'Bahan', 'Lainnya') NOT NULL, label_opsi VARCHAR(100) NOT NULL, tambahan_biaya DECIMAL(10,2) NOT NULL DEFAULT 0, KEY idx_po_product (product_id), CONSTRAINT fk_po_product FOREIGN KEY (product_id) REFERENCES offset_products(id) ON DELETE CASCADE) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS pricing_rules (id VARCHAR(50) PRIMARY KEY, product_id VARCHAR(50) NOT NULL, min_qty INT NOT NULL DEFAULT 0, max_qty INT NOT NULL DEFAULT 0, unit_price DECIMAL(10,2) NOT NULL DEFAULT 0, KEY idx_pr_product (product_id), CONSTRAINT fk_pr_product FOREIGN KEY (product_id) REFERENCES offset_products(id) ON DELETE CASCADE) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS offset_orders (id VARCHAR(50) PRIMARY KEY, order_number VARCHAR(50) UNIQUE, product_id VARCHAR(50), customer_id VARCHAR(50), qty INT DEFAULT 1, spesifikasi_json TEXT, total_estimasi_produksi DECIMAL(15,2) DEFAULT 0, total_biaya_desain DECIMAL(15,2) DEFAULT 0, grand_total DECIMAL(15,2) DEFAULT 0, status_order VARCHAR(50) DEFAULT 'Pending', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS design_sessions (id VARCHAR(50) PRIMARY KEY, technician_id VARCHAR(50), order_id VARCHAR(50), start_time DATETIME, end_time DATETIME, current_duration INT DEFAULT 0, hourly_rate DECIMAL(15,2) DEFAULT 50000, status VARCHAR(50) DEFAULT 'Running') ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS tiered_pricing_rules (id INT AUTO_INCREMENT PRIMARY KEY, product_id VARCHAR(50) NOT NULL, min_kuantitas INT NOT NULL, max_kuantitas INT DEFAULT NULL, diskon_persen DECIMAL(5,2) DEFAULT 0.00, harga_per_unit_akhir DECIMAL(10,2) NOT NULL, urutan_tier INT NOT NULL, KEY idx_tpr_product (product_id), CONSTRAINT fk_tpr_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS pricing_logs (id INT AUTO_INCREMENT PRIMARY KEY, product_id VARCHAR(50) NOT NULL, user_id VARCHAR(50) NOT NULL, payload_sebelum TEXT, payload_sesudah TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, KEY idx_pl_product (product_id), KEY idx_pl_user (user_id), CONSTRAINT fk_pl_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE, CONSTRAINT fk_pl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB`,

        `CREATE TABLE IF NOT EXISTS attendance (id INT AUTO_INCREMENT PRIMARY KEY, employee_id VARCHAR(50), date DATE, clock_in DATETIME, clock_out DATETIME, work_hours DECIMAL(5,2) DEFAULT 0, notes TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS employee_loans (id VARCHAR(50) PRIMARY KEY, employee_id VARCHAR(50), amount DECIMAL(15,2), remaining_amount DECIMAL(15,2), date DATE, description TEXT, status VARCHAR(50) DEFAULT 'unpaid', created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS design_assignments (id INT AUTO_INCREMENT PRIMARY KEY, task_id VARCHAR(50), designer_id VARCHAR(50), status VARCHAR(50) DEFAULT 'ditugaskan', started_at DATETIME, finished_at DATETIME, assigned_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, catatan TEXT, file_hasil_desain TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS suppliers (id VARCHAR(50) PRIMARY KEY, name VARCHAR(100), contact_person VARCHAR(100), phone VARCHAR(20), address TEXT, notes TEXT, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS purchases (id VARCHAR(50) PRIMARY KEY, invoice_no VARCHAR(50) UNIQUE, supplier_id VARCHAR(50), supplier_name VARCHAR(100), date DATETIME, total_amount DECIMAL(15,2) DEFAULT 0, payment_status VARCHAR(50) DEFAULT 'lunas', notes TEXT, user_id VARCHAR(50), created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP, updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS purchase_items (id INT AUTO_INCREMENT PRIMARY KEY, purchase_id VARCHAR(50), item_type VARCHAR(50), item_id VARCHAR(50), item_name VARCHAR(200), qty DECIMAL(10,2) DEFAULT 0, unit_cost DECIMAL(15,2) DEFAULT 0, subtotal DECIMAL(15,2) DEFAULT 0) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS stock_movements (id INT AUTO_INCREMENT PRIMARY KEY, product_id VARCHAR(50), type VARCHAR(20), qty DECIMAL(10,2), reference VARCHAR(100), notes TEXT, date DATETIME DEFAULT CURRENT_TIMESTAMP, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS material_movements (id INT AUTO_INCREMENT PRIMARY KEY, material_id VARCHAR(50), tipe VARCHAR(20), jumlah DECIMAL(10,2), satuan VARCHAR(20), referensi VARCHAR(100), catatan TEXT, user_id VARCHAR(50), tanggal DATETIME DEFAULT CURRENT_TIMESTAMP, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS fotocopy_prices (id VARCHAR(50) PRIMARY KEY, paper VARCHAR(50), color VARCHAR(20), side VARCHAR(10), price DECIMAL(15,2) DEFAULT 0, label VARCHAR(255)) ENGINE=InnoDB`,
        `CREATE TABLE IF NOT EXISTS machines (
            id VARCHAR(50) PRIMARY KEY,
            name VARCHAR(100) NOT NULL,
            code VARCHAR(50) UNIQUE,
            category VARCHAR(50) DEFAULT 'Fotocopy',
            brand VARCHAR(50) DEFAULT 'Canon',
            model VARCHAR(50) DEFAULT 'iR-ADV 4225',
            ip_address VARCHAR(50) DEFAULT '100.100.30.50',
            port INT DEFAULT 8000,
            protocol VARCHAR(20) DEFAULT 'HTTP',
            status VARCHAR(20) DEFAULT 'ready',
            is_active TINYINT(1) DEFAULT 1,
            latency INT DEFAULT 0,
            location VARCHAR(100) DEFAULT 'Area Kasir & Fotocopy',
            counter_total BIGINT DEFAULT 0,
            counter_bw BIGINT DEFAULT 0,
            counter_color BIGINT DEFAULT 0,
            last_ping_at DATETIME NULL,
            last_status_detail VARCHAR(255) NULL,
            notes TEXT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
        ) ENGINE=InnoDB`
    ];

    for (const sql of schemas) {
        await db.query(sql);
    }

    // --- Seed Default Users (if empty) ---
    const [userRows] = await db.query('SELECT COUNT(*) as count FROM users');
    if (userRows[0].count === 0) {
        logInfo('🌱 Seeding default users (Admin, Kasir, Operator, Teknisi, Desainer)...');
        const bcrypt = require('bcryptjs');
        const adminPass = await bcrypt.hash('admin123', 10);
        const kasirPass = await bcrypt.hash('kasir123', 10);
        const operatorPass = await bcrypt.hash('operator123', 10);
        const teknisiPass = await bcrypt.hash('teknisi123', 10);
        const desainerPass = await bcrypt.hash('desainer123', 10);

        await db.query(`
            INSERT INTO users (id, name, username, password, role) VALUES
            ('u1', 'Admin Utama', 'admin', ?, 'admin'),
            ('u2', 'Kasir Depan', 'kasir', ?, 'kasir'),
            ('u3', 'Operator Cetak', 'operator', ?, 'operator'),
            ('u4', 'Teknisi Abadi', 'teknisi', ?, 'teknisi'),
            ('des001', 'Desainer Pro', 'desainer', ?, 'desainer')
        `, [adminPass, kasirPass, operatorPass, teknisiPass, desainerPass]);
        logInfo('✅ Default users created successfully!');
    }

    // --- Seed Default Settings ---
    const defaultSettings = [
        ['tarif_desain_per_jam', '50000'],
        ['ppn_persen', '11'],
        ['tax_enabled', 'false'],
        ['tax_percentage', '11'],
        ['master_kategori_bahan', JSON.stringify(['digital', 'offset', 'atk', 'finishing'])],
        ['master_satuan_unit', JSON.stringify(['lembar', 'roll', 'm2', 'pcs', 'box'])]
    ];
    for (const [k, v] of defaultSettings) {
        await db.query('INSERT IGNORE INTO settings (`key`, `value`) VALUES (?, ?)', [k, v]);
    }

    // --- Seed Fotocopy Prices (if empty) ---
    const [fcRows] = await db.query('SELECT COUNT(*) as count FROM fotocopy_prices');
    if (fcRows[0].count === 0) {
        logInfo('🌱 Seeding default fotocopy prices...');
        await db.query(`
            INSERT INTO fotocopy_prices (id, paper, color, side, price, label) VALUES
            ('fc1', 'HVS A4', 'bw', '1', 250, 'HVS A4 - B/W - 1 Sisi'),
            ('fc2', 'HVS A4', 'bw', '2', 400, 'HVS A4 - B/W - Bolak-balik'),
            ('fc3', 'HVS F4', 'bw', '1', 250, 'HVS F4 - B/W - 1 Sisi'),
            ('fc4', 'HVS F4', 'bw', '2', 400, 'HVS F4 - B/W - Bolak-balik'),
            ('fc5', 'HVS A3', 'bw', '1', 500, 'HVS A3 - B/W - 1 Sisi'),
            ('fc6', 'HVS A4', 'color', '1', 1500, 'HVS A4 - Warna - 1 Sisi')
        `);
        logInfo('✅ Default fotocopy prices created!');
    }

    // --- Seed Machines in MySQL (if empty) ---
    const [mRows] = await db.query('SELECT COUNT(*) as count FROM machines');
    if (mRows[0].count === 0) {
        logInfo('🌱 Seeding default printing machines in MySQL...');
        await db.query(`
            INSERT INTO machines (id, name, code, category, brand, model, ip_address, port, protocol, status, location, notes) VALUES
            ('msn-1', 'Canon IR Advance 4225', 'MSN-FC-01', 'Fotocopy', 'Canon', 'iR-ADV 4225', '100.100.30.50', 8000, 'HTTP', 'ready', 'Area Kasir & Fotocopy', 'Mesin fotocopy B/W & Scan multifungsi utama'),
            ('msn-2', 'Mesin Produksi Warna A3+', 'MSN-PROD-01', 'Produksi Warna A3+', 'Konica Minolta', 'bizhub PRO C1060L', '100.100.30.55', 9100, 'TCP', 'ready', 'Ruang Produksi Digital A3+', 'Cetak cepat kartu nama, brosur, poster A3+'),
            ('msn-3', 'Mesin Cetak Banner Outdoor 3.2m', 'MSN-OUT-01', 'Banner Outdoor', 'Flora', 'Starfire 3.2m', '100.100.30.60', 9100, 'TCP', 'ready', 'Workshop Belakang', 'Cetak spanduk flexi, baliho, banner outdoor'),
            ('msn-4', 'Mesin Cetak Indoor & X-Banner', 'MSN-IN-01', 'Banner Indoor', 'Epson', 'SureColor P-Series', '100.100.30.65', 9100, 'TCP', 'ready', 'Ruang Desain & Finishing', 'Cetak albatros indoor, stiker ritrama, x-banner')
        `);
        logInfo('✅ Default printing machines created in MySQL!');
    }
}

module.exports = {
    runMigrations,
    ensureMasterTablesMySQL,
    ensureUnifiedTablesSQLite,
    patchUnifiedColumnsSQLite,
    ensureUnifiedTablesMySQL,
    patchUnifiedColumnsMySQL
};
