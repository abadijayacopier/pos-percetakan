const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
require('dotenv').config({ path: path.join(__dirname, '.env') });
const { testConnection } = require('./config/database');
require('./config/firebase');
const licenseGuard = require('./middleware/licenseGuard');

const app = express();
const isTestEnv = process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST);

// Global Error Handlers to prevent crash (disabled in test runner so failures surface cleanly)
if (!isTestEnv) {
    process.on('unhandledRejection', (reason, promise) => {
        console.error('Unhandled Rejection at:', promise, 'reason:', reason);
    });

    process.on('uncaughtException', (err) => {
        console.error('Uncaught Exception thrown:', err);
    });
}

const PORT = process.env.PORT || 5001;

// Middleware - CORS (supports comma-separated CORS_ORIGIN + Capacitor Android/iOS origins)
const defaultCapacitorOrigins = ['https://localhost', 'http://localhost', 'capacitor://localhost'];
const configuredOrigins = (process.env.CORS_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
const allowedOrigins = Array.from(new Set([...configuredOrigins, ...defaultCapacitorOrigins]));

const corsOptions = {
    origin: process.env.NODE_ENV === 'production'
        ? (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
                return callback(null, true);
            }
            return callback(new Error(`Origin ${origin} not allowed by CORS`));
        }
        : true, // Allow all in development
    credentials: true
};
app.use(cors(corsOptions));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Database Middleware (Must be before routes)
const dbMiddleware = require('./middleware/dbMiddleware');
app.use(dbMiddleware);

// License Guard (Melindungi seluruh API kecuali rute aktivasi/auth)
app.use(licenseGuard);

// Request Logger
if (!isTestEnv) {
    app.use((req, res, next) => {
        console.log(`[${new Date().toLocaleTimeString()}] ${req.method} ${req.url}`);
        next();
    });
}

app.use('/uploads', express.static(path.join(__dirname, 'public/uploads')));

// API root test (only for /api direct hit)
app.get('/api', (req, res) => {
    res.json({ message: 'POS Abadi Jaya API is running!' });
});

const pricingRouter = require('./routes/pricing');

app.use('/api/service', require('./routes/service'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/transactions', require('./routes/transactions'));
app.use('/api/shifts', require('./routes/shifts'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/customers', require('./routes/customers'));
app.use('/api/finance', require('./routes/finance'));
app.use('/api/suppliers', require('./routes/suppliers'));
app.use('/api/print', require('./routes/print'));
app.use('/api/materials', require('./routes/materials'));
app.use('/api/machines', require('./routes/machines'));
app.use('/api/design-logs', require('./routes/design-logs'));
app.use('/api/offset-orders', require('./routes/offset_orders'));
app.use('/api/spk', require('./routes/spk'));
app.use('/api/wa-config', require('./routes/wa-config'));
app.use('/api/wa-gateway', require('./routes/wa-gateway'));
app.use('/api/pricing', pricingRouter);
app.use('/api/designers', require('./routes/designers'));
app.use('/api/settings', require('./routes/settings'));
app.use('/api/users', require('./routes/users'));
app.use('/api/purchases', require('./routes/purchases'));
app.use('/api/qris', require('./routes/qris'));
// Increase event listener limit to prevent MaxListenersExceededWarning
require('events').EventEmitter.defaultMaxListeners = 20;

const dpTasksRouter = require('./routes/dp_tasks');
app.use('/api/dp-tasks', dpTasksRouter);
app.use('/api/dp_tasks', dpTasksRouter); // Backwards-compatible alias
app.use('/api/handovers', require('./routes/handovers'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/employees', require('./routes/employees'));
app.use('/api/payroll', require('./routes/payroll'));
app.use('/api/health', require('./routes/health'));

// SaaS & Platform Management
app.use('/api/super-auth', require('./routes/super-auth'));
app.use('/api/super-admin', require('./routes/super-admin'));
app.use('/api/subscriptions', require('./routes/subscription'));

// ─── Serve Frontend (client/dist) ───
const clientDistPath = path.join(__dirname, '..', 'client', 'dist');
if (fs.existsSync(clientDistPath)) {
    app.use(express.static(clientDistPath));
    // SPA fallback: any non-API route serves index.html
    app.get('*', (req, res, next) => {
        if (req.path.startsWith('/api/')) return next();
        res.sendFile(path.join(clientDistPath, 'index.html'));
    });
    if (!isTestEnv) {
        console.log('📦 Serving frontend from:', clientDistPath);
    }
} else {
    app.get('/', (req, res) => {
        res.json({ message: 'POS Abadi Jaya API is running! (Frontend not built)' });
    });
}

// Global Error Handler (Multer file upload limits & malformed JSON)
app.use((err, req, res, next) => {
    if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
            return res.status(413).json({
                error: 'Ukuran file terlalu besar',
                message: 'Ukuran file melebihi batas maksimal yang diizinkan'
            });
        }
        return res.status(400).json({
            error: 'Upload file gagal',
            message: err.message
        });
    }
    if (err && err.type === 'entity.parse.failed') {
        return res.status(400).json({
            error: 'Format JSON tidak valid',
            message: err.message
        });
    }
    return next(err);
});

const startServer = async () => {
    // 1. Run Database Migrations (Auto-Heal & Auto-Patch)
    const { runMigrations } = require('./database/migrationManager');
    await runMigrations();

    // Test koneksi database saat start
    await testConnection();

    return app.listen(PORT, () => {
        console.log(`🚀 Server backend berjalan di http://localhost:${PORT}`);

        // Start Telegram Bot Polling (Interactive Commands)
        try {
            const { startPolling } = require('./utils/telegramBot');
            startPolling();
        } catch (e) {
            console.error('❌ Gagal mengaktifkan Telegram Bot Polling:', e.message);
        }

        // Start Automatic Daily Backup
        try {
            const { initAutoBackup } = require('./utils/autoBackup');
            initAutoBackup();
        } catch (e) {
            console.error('❌ Gagal mengaktifkan Auto Backup:', e.message);
        }
    });
};

if (require.main === module && !process.env.VITEST && process.env.NODE_ENV !== 'test') {
    startServer();
}

app.app = app;
app.startServer = startServer;
module.exports = app;
