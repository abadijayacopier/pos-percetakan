const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { getTenantPool, getActivePool, getConfigState, sqlGreatestZero, sqlCurrentDate } = require('../config/database');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
    createServiceSchema,
    updateServiceSchema,
    updateServiceStatusSchema,
    payServiceSchema,
    publicServiceSchema
} = require('../validations/serviceSchema');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const TenantManager = require('../utils/tenantManager');
const { sendServiceNotification } = require('../utils/notificationHelper');

const uploadDir = path.join(__dirname, '../public/uploads/service');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'service-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage, limits: { fileSize: 5 * 1024 * 1024 } });

const handleSingleUpload = (fieldName) => (req, res, next) => {
    upload.single(fieldName)(req, res, (err) => {
        if (err) {
            if (err instanceof multer.MulterError) {
                if (err.code === 'LIMIT_FILE_SIZE') {
                    return res.status(413).json({
                        error: 'Ukuran file terlalu besar',
                        message: 'Ukuran file melebihi batas maksimal 5MB'
                    });
                }
                return res.status(400).json({ error: 'Upload file gagal', message: err.message });
            }
            return next(err);
        }
        return next();
    });
};

const { logActivity } = require('../utils/logger');

async function generateServiceNo(conn) {
    const date = new Date();
    const dateStr = date.getFullYear() + String(date.getMonth() + 1).padStart(2, '0') + String(date.getDate()).padStart(2, '0');
    const prefix = `SRV-${dateStr}-`;
    const [rows] = await conn.query(
        'SELECT service_no FROM service_orders WHERE service_no LIKE ?',
        [`${prefix}%`]
    );
    let maxNum = 0;
    for (const row of rows) {
        const sno = String(row.service_no || '');
        if (!sno.startsWith(prefix)) continue;
        const suffix = sno.slice(prefix.length);
        if (/^\d+$/.test(suffix)) {
            const parsed = parseInt(suffix, 10);
            if (Number.isFinite(parsed) && parsed > maxNum) {
                maxNum = parsed;
            }
        }
    }
    const nextNum = maxNum + 1;
    return `${prefix}${String(nextNum).padStart(4, '0')}`;
}

// DELETE Order Service
router.delete('/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    const connection = await req.db.getConnection();
    try {
        await connection.beginTransaction();

        const [orders] = await connection.query('SELECT id, service_no, customer_name FROM service_orders WHERE id = ?', [req.params.id]);
        if (orders.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Tiket tidak ditemukan.' });
        }
        const orderInfo = `${orders[0].service_no} (${orders[0].customer_name})`;

        const [parts] = await connection.query('SELECT product_id, qty FROM service_spareparts WHERE service_order_id = ?', [req.params.id]);

        for (const item of parts) {
            if (item.product_id) {
                await connection.query('UPDATE products SET stock = stock + ? WHERE id = ?', [item.qty, item.product_id]);
                await connection.query(
                    `INSERT INTO stock_movements (product_id, type, qty, reference, notes)
                     VALUES (?, 'in', ?, ?, ?)`,
                    [item.product_id, item.qty, `SRV-${req.params.id}`, `Pengembalian sparepart hapus service ${orders[0].service_no}`]
                );
            }
        }

        await connection.query('DELETE FROM service_spareparts WHERE service_order_id = ?', [req.params.id]);
        const [result] = await connection.query('DELETE FROM service_orders WHERE id = ?', [req.params.id]);

        if (result.affectedRows === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Tiket tidak ditemukan.' });
        }

        await logActivity(req.user.id, 'DELETE_SERVICE', 'Service', `Hapus tiket service: ${orderInfo}`, req.ip, req.user.name);

        await connection.commit();
        res.json({ message: 'Tiket service berhasil dihapus dan stok dikembalikan.' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ message: 'Gagal menghapus tiket.', error: error.message });
    } finally {
        connection.release();
    }
});

// 1. GET Semua Order Service
router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT so.id, so.service_no AS serviceNo, so.customer_id AS customerId, so.customer_name AS customerName, so.phone,
                   so.machine_info AS machineInfo, so.serial_no AS serialNo, so.complaint, so.condition_physic AS conditionPhysic,
                   so.diagnosis, so.labor_cost AS laborCost, so.dp_amount AS dpAmount, so.total_cost AS totalCost, so.status,
                   so.technician_id AS technicianId, u.name AS technicianName,
                   so.warranty_end AS warrantyEnd, so.created_at AS createdAt, so.updated_at AS updatedAt
            FROM service_orders so
            LEFT JOIN users u ON u.id = so.technician_id
            ORDER BY so.created_at DESC, so.id DESC
        `);
        res.json(rows);
    } catch (error) {
        res.status(500).json({ message: 'Gagal mengambil data service' });
    }
});

// 2. GET Detail & Spareparts
router.get('/:id', verifyToken, async (req, res) => {
    try {
        const [orders] = await req.db.query(`
            SELECT so.id, so.service_no AS serviceNo, so.customer_id AS customerId, so.customer_name AS customerName, so.phone,
                   so.machine_info AS machineInfo, so.serial_no AS serialNo, so.complaint, so.condition_physic AS conditionPhysic,
                   so.diagnosis, so.labor_cost AS laborCost, so.dp_amount AS dpAmount, so.total_cost AS totalCost, so.status,
                   so.technician_id AS technicianId, u.name AS technicianName,
                   so.warranty_end AS warrantyEnd, so.created_at AS createdAt, so.updated_at AS updatedAt
            FROM service_orders so
            LEFT JOIN users u ON u.id = so.technician_id
            WHERE so.id = ?
        `, [req.params.id]);
        if (orders.length === 0) return res.status(404).json({ message: 'Order tidak ditemukan' });

        const [rawSpareparts] = await req.db.query('SELECT * FROM service_spareparts WHERE service_order_id = ?', [req.params.id]);
        const spareparts = rawSpareparts.map((sp) => ({
            ...sp,
            productId: sp.product_id ?? sp.productId ?? null,
            subtotal: (Number(sp.qty) || 0) * (Number(sp.price) || 0)
        }));
        res.json({ ...orders[0], spareparts });
    } catch (error) {
        res.status(500).json({ message: 'Gagal muat detail service' });
    }
});

// 3. POST Order Service Baru
router.post('/', verifyToken, requireRole(['teknisi', 'admin', 'kasir']), validate(createServiceSchema), async (req, res) => {
    const connection = await req.db.getConnection();
    try {
        await connection.beginTransaction();
        const {
            serviceNo, customerId, customerName, phone, machineInfo, serialNo,
            complaint, conditionPhysic, diagnosis, status, technicianId, warrantyEnd,
            dpAmount, laborCost, spareparts
        } = req.body;

        const finalServiceNo = serviceNo || await generateServiceNo(connection);
        const [dup] = await connection.query('SELECT id FROM service_orders WHERE service_no = ?', [finalServiceNo]);
        if (dup.length > 0) {
            await connection.rollback();
            return res.status(409).json({ message: `Nomor service ${finalServiceNo} sudah terdaftar.` });
        }

        const [result] = await connection.query(`
            INSERT INTO service_orders
            (service_no, customer_id, customer_name, phone, machine_info, serial_no, complaint, condition_physic, diagnosis, status, technician_id, warranty_end, dp_amount, labor_cost)
            VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
            finalServiceNo,
            customerId || null,
            customerName,
            phone || '',
            machineInfo,
            serialNo || null,
            complaint,
            conditionPhysic || null,
            diagnosis || null,
            status || 'diterima',
            technicianId || null,
            warrantyEnd || null,
            Number(dpAmount) || 0,
            Number(laborCost) || 0
        ]);

        const newId = result.insertId;

        let totalSparepartCost = 0;
        if (spareparts && Array.isArray(spareparts) && spareparts.length > 0) {
            for (const sp of spareparts) {
                if (sp.productId) {
                    const [prodRows] = await connection.query('SELECT id FROM products WHERE id = ?', [sp.productId]);
                    if (prodRows.length === 0) {
                        await connection.rollback();
                        return res.status(404).json({ message: `Produk sparepart ${sp.productId} tidak ditemukan.` });
                    }
                }

                await connection.query(`
                    INSERT INTO service_spareparts(service_order_id, name, qty, price, product_id)
                    VALUES(?, ?, ?, ?, ?)
                `, [newId, sp.name, sp.qty, sp.price, sp.productId || null]);

                if (sp.productId) {
                    await connection.query(`UPDATE products SET stock = ${sqlGreatestZero('stock - ?')} WHERE id = ?`, [sp.qty, sp.productId]);
                    await connection.query(
                        `INSERT INTO stock_movements (product_id, type, qty, reference, notes)
                         VALUES (?, 'out', ?, ?, ?)`,
                        [sp.productId, sp.qty, `SRV-${newId}`, `Pemakaian sparepart service ${newId}`]
                    );
                }
                totalSparepartCost += (Number(sp.qty) || 0) * (Number(sp.price) || 0);
            }
        }

        const grandTotal = (Number(laborCost) || 0) + totalSparepartCost;
        await connection.query('UPDATE service_orders SET total_cost = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [grandTotal, newId]);

        if (customerId) {
            await connection.query('UPDATE customers SET total_trx = total_trx + 1 WHERE id = ?', [customerId]);
        }

        await logActivity(req.user.id, 'CREATE_SERVICE', customerName, `Terima service baru: ${finalServiceNo} (${machineInfo})`, req.ip, req.user.name);

        await connection.commit();

        try {
            await sendServiceNotification({ serviceNo: finalServiceNo, service_no: finalServiceNo, customerName, phone, machineInfo }, 'received');
        } catch (waErr) {
            console.error('Gagal kirim notifikasi WA service:', waErr);
        }

        res.status(201).json({ message: 'Penerimaan service berhasil dicatat!', id: newId, serviceNo: finalServiceNo });
    } catch (error) {
        await connection.rollback();
        const msg = String(error?.message || '');
        if (error?.code === 'ER_DUP_ENTRY' || msg.includes('UNIQUE constraint failed')) {
            return res.status(409).json({ message: 'Nomor service sudah terdaftar.' });
        }
        res.status(500).json({ message: 'Gagal membuat order service', error: error.message });
    } finally {
        connection.release();
    }
});

// 4. PUT Update Diagnosa / Partial Status
router.put('/:id', verifyToken, requireRole(['teknisi', 'admin', 'kasir']), validate(updateServiceSchema), async (req, res) => {
    const connection = await req.db.getConnection();
    try {
        await connection.beginTransaction();

        const [existingRows] = await connection.query('SELECT * FROM service_orders WHERE id = ?', [req.params.id]);
        if (existingRows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Order service tidak ditemukan.' });
        }
        const existing = existingRows[0];

        const body = req.body;
        const mergedCustomerId = body.customerId !== undefined ? body.customerId : existing.customer_id;
        const mergedCustomerName = body.customerName !== undefined ? body.customerName : existing.customer_name;
        const mergedPhone = body.phone !== undefined ? (body.phone ?? '') : existing.phone;
        const mergedMachineInfo = body.machineInfo !== undefined ? body.machineInfo : existing.machine_info;
        const mergedSerialNo = body.serialNo !== undefined ? body.serialNo : existing.serial_no;
        const mergedComplaint = body.complaint !== undefined ? body.complaint : existing.complaint;
        const mergedCondition = body.conditionPhysic !== undefined ? body.conditionPhysic : existing.condition_physic;
        const mergedDiagnosis = body.diagnosis !== undefined ? body.diagnosis : existing.diagnosis;
        const mergedLaborCost = body.laborCost !== undefined ? Number(body.laborCost) : Number(existing.labor_cost || 0);
        const mergedStatus = body.status !== undefined ? body.status : existing.status;
        const mergedWarrantyEnd = body.warrantyEnd !== undefined ? body.warrantyEnd : existing.warranty_end;
        const mergedDpAmount = body.dpAmount !== undefined ? Number(body.dpAmount) : Number(existing.dp_amount || 0);
        const mergedTechnicianId = body.technicianId !== undefined ? body.technicianId : existing.technician_id;

        await connection.query(`
            UPDATE service_orders
            SET customer_id = ?, customer_name = ?, phone = ?, machine_info = ?, serial_no = ?, complaint = ?, condition_physic = ?, diagnosis = ?, labor_cost = ?, status = ?, warranty_end = ?, dp_amount = ?, technician_id = ?, updated_at = CURRENT_TIMESTAMP
            WHERE id = ?
        `, [
            mergedCustomerId,
            mergedCustomerName,
            mergedPhone,
            mergedMachineInfo,
            mergedSerialNo,
            mergedComplaint,
            mergedCondition,
            mergedDiagnosis,
            mergedLaborCost,
            mergedStatus,
            mergedWarrantyEnd,
            mergedDpAmount,
            mergedTechnicianId,
            req.params.id
        ]);

        let totalSparepartCost = 0;
        if (body.spareparts !== undefined) {
            const [oldSpareparts] = await connection.query(
                'SELECT product_id, qty FROM service_spareparts WHERE service_order_id = ? AND product_id IS NOT NULL',
                [req.params.id]
            );

            for (const old of oldSpareparts) {
                await connection.query('UPDATE products SET stock = stock + ? WHERE id = ?', [old.qty, old.product_id]);
                await connection.query(
                    `INSERT INTO stock_movements (product_id, type, qty, reference, notes)
                     VALUES (?, 'in', ?, ?, ?)`,
                    [old.product_id, old.qty, `SRV-${req.params.id}`, `Revisi sparepart service ${existing.service_no}`]
                );
            }

            await connection.query('DELETE FROM service_spareparts WHERE service_order_id = ?', [req.params.id]);

            for (const sp of body.spareparts) {
                if (sp.productId) {
                    const [prodRows] = await connection.query('SELECT id FROM products WHERE id = ?', [sp.productId]);
                    if (prodRows.length === 0) {
                        await connection.rollback();
                        return res.status(404).json({ message: `Produk sparepart ${sp.productId} tidak ditemukan.` });
                    }
                }

                await connection.query(`
                    INSERT INTO service_spareparts(service_order_id, name, qty, price, product_id)
                    VALUES(?, ?, ?, ?, ?)
                `, [req.params.id, sp.name, sp.qty, sp.price, sp.productId || null]);

                if (sp.productId) {
                    await connection.query(`UPDATE products SET stock = ${sqlGreatestZero('stock - ?')} WHERE id = ?`, [sp.qty, sp.productId]);
                    await connection.query(
                        `INSERT INTO stock_movements (product_id, type, qty, reference, notes)
                         VALUES (?, 'out', ?, ?, ?)`,
                        [sp.productId, sp.qty, `SRV-${req.params.id}`, `Pemakaian sparepart service ${existing.service_no}`]
                    );
                }
                totalSparepartCost += (Number(sp.qty) || 0) * (Number(sp.price) || 0);
            }
        } else {
            const [spSumRows] = await connection.query(
                'SELECT COALESCE(SUM(qty * price), 0) AS spSum FROM service_spareparts WHERE service_order_id = ?',
                [req.params.id]
            );
            totalSparepartCost = Number(spSumRows[0]?.spSum || 0);
        }

        const grandTotal = mergedLaborCost + totalSparepartCost;
        await connection.query('UPDATE service_orders SET total_cost = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?', [grandTotal, req.params.id]);

        await logActivity(req.user.id, 'UPDATE_SERVICE', mergedCustomerName, `Update diagnosa service: ${existing.service_no || req.params.id}`, req.ip, req.user.name);

        await connection.commit();
        res.json({ message: 'Data pengerjaan berhasil diupdate!', totalCost: grandTotal });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ message: 'Gagal mengupdate order service', error: error.message });
    } finally {
        connection.release();
    }
});

// 5. PATCH Update Status
router.patch('/:id/status', verifyToken, requireRole(['teknisi', 'admin', 'kasir']), validate(updateServiceStatusSchema), async (req, res) => {
    try {
        const { status } = req.body;
        const [result] = await req.db.query(
            'UPDATE service_orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [status, req.params.id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Order service tidak ditemukan.' });
        }

        const [rows] = await req.db.query(
            'SELECT service_no as serviceNo, customer_name as customerName, phone, machine_info as machineInfo FROM service_orders WHERE id = ?',
            [req.params.id]
        );

        if (rows.length > 0) {
            await logActivity(req.user.id, 'UPDATE_SERVICE_STATUS', rows[0].customerName, `Status service ${rows[0].serviceNo} -> ${status}`, req.ip, req.user.name);

            if (status === 'selesai' || status === 'Selesai') {
                try {
                    await sendServiceNotification(rows[0], 'done');
                } catch (waErr) {
                    console.error('Gagal kirim notifikasi WA service selesai:', waErr);
                }
            }
        }

        res.json({ message: 'Status service diupdate!', status });
    } catch (error) {
        res.status(500).json({ message: 'Gagal memindah status' });
    }
});

// 6. POST Pembayaran Service
router.post('/:id/pay', verifyToken, requireRole(['kasir', 'admin']), validate(payServiceSchema), async (req, res) => {
    const connection = await req.db.getConnection();
    try {
        await connection.beginTransaction();
        const { serviceNo, totalCost } = req.body;

        const [orderRows] = await connection.query(
            'SELECT id, service_no, customer_id, customer_name, status FROM service_orders WHERE id = ?',
            [req.params.id]
        );
        if (orderRows.length === 0) {
            await connection.rollback();
            return res.status(404).json({ message: 'Tiket service tidak ditemukan.' });
        }
        const order = orderRows[0];
        if (order.status === 'diambil') {
            await connection.rollback();
            return res.status(409).json({ message: 'Tiket service sudah dilunasi dan diambil.' });
        }

        const finalServiceNo = serviceNo || order.service_no;
        await connection.query(
            "UPDATE service_orders SET status = 'diambil', total_cost = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
            [totalCost, req.params.id]
        );

        const cashFlowId = 'cf-' + crypto.randomUUID();
        await connection.query(`
            INSERT INTO cash_flow (id, date, type, category, amount, description, reference_id)
            VALUES (?, ${sqlCurrentDate()}, 'in', 'Service Mesin', ?, ?, ?)
        `, [cashFlowId, totalCost, `Biaya Service ${finalServiceNo}`, String(req.params.id)]);

        if (order.customer_id) {
            await connection.query('UPDATE customers SET total_spend = total_spend + ? WHERE id = ?', [totalCost, order.customer_id]);
        }

        const custName = order.customer_name || 'Pelanggan';
        await logActivity(req.user.id, 'PAY_SERVICE', custName, `Pelunasan service: ${finalServiceNo} - Rp ${Number(totalCost).toLocaleString('id-ID')}`, req.ip, req.user.name);

        await connection.commit();
        res.json({ message: 'Pembayaran service berhasil diproses!' });
    } catch (error) {
        await connection.rollback();
        res.status(500).json({ message: 'Gagal memproses pelunasan' });
    } finally {
        connection.release();
    }
});

// 8. POST Public Service Order (Standalone & SaaS Aware)
router.post('/public', handleSingleUpload('photo'), validate(publicServiceSchema), async (req, res) => {
    try {
        const { shopId, customerName, phone, machineInfo, serialNo, complaint, conditionPhysic } = req.body;

        const { mode } = getConfigState();
        let targetDb;
        if (mode === 'standalone') {
            targetDb = req.db || await getActivePool(req);
        } else {
            if (!shopId) return res.status(400).json({ message: 'Shop ID diperlukan.' });
            const shopInfo = await TenantManager.getShopDBName(shopId);
            if (!shopInfo || !shopInfo.dbName) {
                return res.status(404).json({ message: 'Toko tidak ditemukan.' });
            }
            targetDb = getTenantPool(shopInfo.dbName);
        }

        const connection = await targetDb.getConnection();
        try {
            await connection.beginTransaction();
            const photoUrl = req.file ? `/uploads/service/${req.file.filename}` : null;
            const serviceNo = await generateServiceNo(connection);

            const [result] = await connection.query(`
                INSERT INTO service_orders
                (service_no, customer_name, phone, machine_info, serial_no, complaint, condition_physic, status, photo)
                VALUES(?, ?, ?, ?, ?, ?, ?, ?, ?)
            `, [serviceNo, customerName, phone, machineInfo, serialNo || null, complaint, conditionPhysic || 'Dari Landing Page', 'diterima', photoUrl]);

            await connection.commit();
            res.status(201).json({ message: 'Tiket service anda telah diterima!', serviceNo, id: result.insertId });
        } catch (dbErr) {
            await connection.rollback();
            throw dbErr;
        } finally {
            connection.release();
        }
    } catch (error) {
        res.status(500).json({ message: 'Gagal mengirim tiket service.', error: error.message });
    }
});

module.exports = router;
