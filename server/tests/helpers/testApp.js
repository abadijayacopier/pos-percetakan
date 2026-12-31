const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const createTestApp = async () => {
    const dbPath = path.join(
        os.tmpdir(),
        `pos_test_${process.pid}_${crypto.randomUUID()}.sqlite`
    );

    process.env.NODE_ENV = 'test';
    process.env.APP_MODE = 'standalone';
    process.env.DB_TYPE = 'sqlite';
    process.env.SQLITE_PATH = dbPath;
    process.env.DB_CONFIG_PATH = process.env.DB_CONFIG_PATH || path.join(
        os.tmpdir(),
        `pos_test_cfg_${crypto.randomUUID()}.json`
    );
    process.env.JWT_SECRET = process.env.JWT_SECRET || 'test_jwt_secret_key_m1';

    const database = require('../../config/database');
    database.configureDatabase({ mode: 'standalone', dialect: 'sqlite' });

    const ctx = database.createSqliteContext(dbPath);
    const { runMigrations } = require('../../database/migrationManager');
    await database.runWithSqliteContext(ctx, async () => {
        await runMigrations({ mode: 'standalone', dialect: 'sqlite' });
    });

    const db = {
        query: (...args) => database.runWithSqliteContext(ctx, () => database.db.query(...args)),
        all: (...args) => database.runWithSqliteContext(ctx, () => database.db.all(...args)),
        getConnection: (...args) => database.runWithSqliteContext(ctx, () => database.db.getConnection(...args)),
        get: (...args) => database.runWithSqliteContext(ctx, async () => {
            const pool = await database.getActivePool();
            return pool.get(...args);
        }),
        run: (...args) => database.runWithSqliteContext(ctx, async () => {
            const pool = await database.getActivePool();
            return pool.run(...args);
        }),
        exec: (...args) => database.runWithSqliteContext(ctx, async () => {
            const pool = await database.getActivePool();
            return pool.exec(...args);
        })
    };

    const rawApp = require('../../index');
    const app = express();
    app.use((req, res, next) => database.runWithSqliteContext(ctx, () => rawApp(req, res, next)));

    const signToken = (user) => jwt.sign(
        {
            id: user.id,
            name: user.name,
            username: user.username,
            role: user.role,
            shopId: 1,
            hwid: 'TEST-HWID'
        },
        process.env.JWT_SECRET,
        { expiresIn: '1h' }
    );

    const seedUser = async ({
        id = `usr-${crypto.randomUUID().slice(0, 8)}`,
        name = 'Test User',
        username = `user_${crypto.randomUUID().slice(0, 8)}`,
        password = 'password123',
        role = 'kasir',
        isActive = true
    } = {}) => {
        const hashed = await bcrypt.hash(password, 10);
        const activeInt = isActive ? 1 : 0;
        await db.query(
            'INSERT INTO users (id, name, username, password, role, is_active) VALUES (?, ?, ?, ?, ?, ?)',
            [id, name, username, hashed, role, activeInt]
        );
        return { id, name, username, role, isActive: Boolean(activeInt) };
    };

    const defaultUsers = {
        admin: { id: 'u1', name: 'Admin Utama', username: 'admin', role: 'admin' },
        kasir: { id: 'u2', name: 'Kasir Depan', username: 'kasir', role: 'kasir' },
        operator: { id: 'u3', name: 'Operator Cetak', username: 'operator', role: 'operator' },
        teknisi: { id: 'u4', name: 'Teknisi Abadi', username: 'teknisi', role: 'teknisi' },
        desainer: { id: 'des001', name: 'Desainer Pro', username: 'desainer', role: 'desainer' }
    };

    const tokens = {
        admin: signToken(defaultUsers.admin),
        kasir: signToken(defaultUsers.kasir),
        operator: signToken(defaultUsers.operator),
        teknisi: signToken(defaultUsers.teknisi),
        desainer: signToken(defaultUsers.desainer)
    };

    const headers = {
        adminHeader: () => ({ Authorization: `Bearer ${tokens.admin}` }),
        kasirHeader: () => ({ Authorization: `Bearer ${tokens.kasir}` }),
        operatorHeader: () => ({ Authorization: `Bearer ${tokens.operator}` }),
        teknisiHeader: () => ({ Authorization: `Bearer ${tokens.teknisi}` }),
        designerHeader: () => ({ Authorization: `Bearer ${tokens.desainer}` }),
        authHeader: (userOrRole) => {
            if (typeof userOrRole === 'string' && tokens[userOrRole]) {
                return { Authorization: `Bearer ${tokens[userOrRole]}` };
            }
            return { Authorization: `Bearer ${signToken(userOrRole)}` };
        }
    };

    const teardown = async () => {
        await database.runWithSqliteContext(ctx, () => database.closeSqlite());
        const filesToRemove = [
            dbPath,
            `${dbPath}-wal`,
            `${dbPath}-shm`,
            `${dbPath}-journal`
        ];
        for (const f of filesToRemove) {
            fs.rmSync(f, { force: true });
        }
    };

    return {
        app,
        db,
        dbPath,
        database,
        tokens,
        headers,
        signToken,
        seedUser,
        teardown
    };
};

module.exports = { createTestApp };
