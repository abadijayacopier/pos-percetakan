const express = require('express');
const router = express.Router();
const net = require('net');
const http = require('http');
const { verifyToken, requireRole } = require('../middleware/auth');

/**
 * Probe a machine using TCP Socket with optional HTTP status detection
 * @param {string} host IP address or hostname
 * @param {number} port Target port (default 8000, 9100, 80)
 * @param {number} timeout Milliseconds
 * @returns {Promise<{online: boolean, status: string, latency: number, detail: string}>}
 */
const probeMachine = (host, port = 8000, timeout = 2500) => {
    return new Promise((resolve) => {
        const cleanHost = String(host || '').trim();
        const cleanPort = parseInt(port, 10) || 8000;

        if (!cleanHost) {
            return resolve({
                online: false,
                status: 'offline',
                latency: 0,
                detail: 'IP address tidak valid'
            });
        }

        const startTime = Date.now();
        const socket = new net.Socket();
        let settled = false;

        socket.setTimeout(timeout);

        socket.on('connect', () => {
            const latency = Date.now() - startTime;
            settled = true;
            socket.destroy();

            // If it's an HTTP port (8000, 80, 8080), perform quick HTTP probe for server details
            if ([8000, 80, 8080].includes(cleanPort)) {
                const req = http.request({
                    host: cleanHost,
                    port: cleanPort,
                    method: 'GET',
                    path: '/',
                    timeout: 2000
                }, (res) => {
                    const serverHeader = res.headers['server'] || '';
                    let status = 'ready';
                    let detail = `Online (${latency}ms) • HTTP ${res.statusCode}`;
                    if (serverHeader) detail += ` [${serverHeader}]`;

                    resolve({
                        online: true,
                        status,
                        latency,
                        detail
                    });
                });

                req.on('error', () => {
                    resolve({
                        online: true,
                        status: 'ready',
                        latency,
                        detail: `Port ${cleanPort} Terbuka (${latency}ms)`
                    });
                });

                req.on('timeout', () => {
                    req.destroy();
                    resolve({
                        online: true,
                        status: 'ready',
                        latency,
                        detail: `Port ${cleanPort} Terbuka (${latency}ms)`
                    });
                });

                req.end();
            } else {
                resolve({
                    online: true,
                    status: 'ready',
                    latency,
                    detail: `Port RAW ${cleanPort} Terhubung (${latency}ms)`
                });
            }
        });

        socket.on('timeout', () => {
            if (!settled) {
                settled = true;
                socket.destroy();
                resolve({
                    online: false,
                    status: 'offline',
                    latency: 0,
                    detail: `Koneksi Timeout (${timeout}ms)`
                });
            }
        });

        socket.on('error', (err) => {
            if (!settled) {
                settled = true;
                socket.destroy();
                const detail = err.code === 'ECONNREFUSED'
                    ? `Port ${cleanPort} Ditolak (Host Aktif)`
                    : `Gagal: ${err.message || 'Koneksi Terputus'}`;
                resolve({
                    online: false,
                    status: 'offline',
                    latency: 0,
                    detail
                });
            }
        });

        socket.connect(cleanPort, cleanHost);
    });
};

// 1. GET ALL MACHINES
router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT id, name, code, category, brand, model, ip_address AS ipAddress, 
                   port, protocol, status, is_active AS isActive, latency, location, 
                   counter_total AS counterTotal, counter_bw AS counterBw, counter_color AS counterColor,
                   last_ping_at AS lastPingAt, last_status_detail AS lastStatusDetail, notes,
                   created_at AS createdAt, updated_at AS updatedAt
            FROM machines
            ORDER BY category ASC, name ASC
        `);
        res.json(rows || []);
    } catch (error) {
        console.error('Error fetching machines:', error);
        res.status(500).json({ message: 'Gagal memuat data mesin percetakan', error: error.message });
    }
});

// 2. GET SUMMARY STATS
router.get('/status-summary', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT 
                COUNT(*) AS total,
                SUM(CASE WHEN status = 'ready' THEN 1 ELSE 0 END) AS ready,
                SUM(CASE WHEN status = 'running' THEN 1 ELSE 0 END) AS running,
                SUM(CASE WHEN status = 'warning' THEN 1 ELSE 0 END) AS warning,
                SUM(CASE WHEN status = 'offline' THEN 1 ELSE 0 END) AS offline
            FROM machines
            WHERE is_active = 1
        `);
        const stats = rows[0] || { total: 0, ready: 0, running: 0, warning: 0, offline: 0 };
        res.json({
            total: parseInt(stats.total || 0, 10),
            ready: parseInt(stats.ready || 0, 10),
            running: parseInt(stats.running || 0, 10),
            warning: parseInt(stats.warning || 0, 10),
            offline: parseInt(stats.offline || 0, 10),
        });
    } catch (error) {
        console.error('Error fetching machine summary:', error);
        res.status(500).json({ message: 'Gagal memuat ringkasan mesin', error: error.message });
    }
});

// 3. CREATE MACHINE
router.post('/', verifyToken, requireRole(['admin', 'operator']), async (req, res) => {
    try {
        const {
            name, code, category = 'Fotocopy', brand = 'Canon', model = '',
            ipAddress, port = 8000, protocol = 'HTTP', location = '', notes = ''
        } = req.body;

        if (!name || !name.trim()) {
            return res.status(400).json({ message: 'Nama mesin wajib diisi' });
        }
        if (!ipAddress || !ipAddress.trim()) {
            return res.status(400).json({ message: 'IP Address mesin wajib diisi' });
        }

        const id = `msn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const cleanCode = (code && code.trim()) || `MSN-${Date.now().toString().slice(-4)}`;
        const cleanPort = parseInt(port, 10) || 8000;

        // Auto-probe initial status
        const probeResult = await probeMachine(ipAddress.trim(), cleanPort);
        const now = new Date();

        await req.db.query(`
            INSERT INTO machines 
            (id, name, code, category, brand, model, ip_address, port, protocol, status, is_active, latency, location, last_ping_at, last_status_detail, notes)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)
        `, [
            id, name.trim(), cleanCode, category, brand, model, ipAddress.trim(), cleanPort, protocol,
            probeResult.status, probeResult.latency, location, now, probeResult.detail, notes
        ]);

        res.status(201).json({
            id,
            name: name.trim(),
            code: cleanCode,
            category,
            brand,
            model,
            ipAddress: ipAddress.trim(),
            port: cleanPort,
            protocol,
            status: probeResult.status,
            latency: probeResult.latency,
            lastStatusDetail: probeResult.detail,
            location,
            message: 'Mesin percetakan berhasil ditambahkan'
        });
    } catch (error) {
        console.error('Error creating machine:', error);
        res.status(500).json({ message: 'Gagal menambahkan mesin percetakan', error: error.message });
    }
});

// 4. UPDATE MACHINE
router.put('/:id', verifyToken, requireRole(['admin', 'operator']), async (req, res) => {
    try {
        const { id } = req.params;
        const {
            name, code, category, brand, model, ipAddress, port, protocol,
            status, location, notes, isActive
        } = req.body;

        const cleanPort = parseInt(port, 10) || 8000;

        // Probe if IP provided
        let probeResult = null;
        if (ipAddress) {
            probeResult = await probeMachine(ipAddress.trim(), cleanPort);
        }

        const updateStatus = probeResult ? probeResult.status : (status || 'ready');
        const latency = probeResult ? probeResult.latency : 0;
        const detail = probeResult ? probeResult.detail : null;
        const now = new Date();

        await req.db.query(`
            UPDATE machines 
            SET name = COALESCE(?, name),
                code = COALESCE(?, code),
                category = COALESCE(?, category),
                brand = COALESCE(?, brand),
                model = COALESCE(?, model),
                ip_address = COALESCE(?, ip_address),
                port = COALESCE(?, port),
                protocol = COALESCE(?, protocol),
                status = ?,
                is_active = COALESCE(?, is_active),
                latency = ?,
                location = COALESCE(?, location),
                last_ping_at = ?,
                last_status_detail = COALESCE(?, last_status_detail),
                notes = COALESCE(?, notes)
            WHERE id = ?
        `, [
            name, code, category, brand, model, ipAddress ? ipAddress.trim() : null, cleanPort, protocol,
            updateStatus, isActive !== undefined ? (isActive ? 1 : 0) : null, latency, location,
            now, detail, notes, id
        ]);

        res.json({ message: 'Data mesin berhasil diperbarui', status: updateStatus, latency, detail });
    } catch (error) {
        console.error('Error updating machine:', error);
        res.status(500).json({ message: 'Gagal memperbarui data mesin', error: error.message });
    }
});

// 5. DELETE MACHINE
router.delete('/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;
        await req.db.query('DELETE FROM machines WHERE id = ?', [id]);
        res.json({ message: 'Mesin berhasil dihapus' });
    } catch (error) {
        console.error('Error deleting machine:', error);
        res.status(500).json({ message: 'Gagal menghapus mesin', error: error.message });
    }
});

// 6. PING SINGLE MACHINE REAL-TIME
router.post('/:id/ping', verifyToken, async (req, res) => {
    try {
        const { id } = req.params;
        const [rows] = await req.db.query('SELECT * FROM machines WHERE id = ?', [id]);
        if (!rows || rows.length === 0) {
            return res.status(404).json({ message: 'Mesin tidak ditemukan' });
        }

        const m = rows[0];
        const probeResult = await probeMachine(m.ip_address, m.port || 8000, 2500);
        const now = new Date();

        await req.db.query(`
            UPDATE machines 
            SET status = ?, latency = ?, last_ping_at = ?, last_status_detail = ?
            WHERE id = ?
        `, [probeResult.status, probeResult.latency, now, probeResult.detail, id]);

        res.json({
            id,
            name: m.name,
            ipAddress: m.ip_address,
            port: m.port,
            online: probeResult.online,
            status: probeResult.status,
            latency: probeResult.latency,
            lastPingAt: now,
            lastStatusDetail: probeResult.detail,
            message: probeResult.online ? `Mesin terhubung (${probeResult.latency}ms)` : 'Mesin offline / tidak merespons'
        });
    } catch (error) {
        console.error('Error pinging machine:', error);
        res.status(500).json({ message: 'Gagal menguji koneksi mesin', error: error.message });
    }
});

// 7. SYNC ALL MACHINES REAL-TIME (PARALLEL PROBE)
router.post('/sync-all', verifyToken, async (req, res) => {
    try {
        const [machines] = await req.db.query('SELECT * FROM machines WHERE is_active = 1');
        if (!machines || machines.length === 0) {
            return res.json({ updatedCount: 0, machines: [] });
        }

        const now = new Date();
        const probePromises = machines.map(async (m) => {
            const probeResult = await probeMachine(m.ip_address, m.port || 8000, 2500);
            try {
                await req.db.query(`
                    UPDATE machines 
                    SET status = ?, latency = ?, last_ping_at = ?, last_status_detail = ?
                    WHERE id = ?
                `, [probeResult.status, probeResult.latency, now, probeResult.detail, m.id]);
            } catch (updateErr) {
                console.error(`Failed to update machine ${m.id} ping:`, updateErr.message);
            }

            return {
                id: m.id,
                name: m.name,
                ipAddress: m.ip_address,
                port: m.port,
                category: m.category,
                status: probeResult.status,
                latency: probeResult.latency,
                lastPingAt: now,
                lastStatusDetail: probeResult.detail,
                online: probeResult.online
            };
        });

        const results = await Promise.all(probePromises);
        res.json({
            updatedCount: results.length,
            syncedAt: now,
            machines: results
        });
    } catch (error) {
        console.error('Error syncing all machines:', error);
        res.status(500).json({ message: 'Gagal menyinkronkan status mesin', error: error.message });
    }
});

module.exports = router;
