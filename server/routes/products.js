const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { getConfigState, getActivePool, getTenantPool } = require('../config/database');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const {
    categorySchema,
    productSchema,
    opnameSchema,
    stockOpnameBodySchema,
    reportDamagedSchema,
    importProductsSchema
} = require('../validations/productSchema');
const TenantManager = require('../utils/tenantManager');
const { logActivity } = require('../utils/logger');

const uploadDir = path.join(__dirname, '../public/uploads/products');
if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'product-' + uniqueSuffix + path.extname(file.originalname));
    }
});
const upload = multer({ storage, limits: { fileSize: 5 * 1024 * 1024 } });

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

const unlinkUploadedFile = (file) => {
    if (file && file.path) {
        try {
            if (fs.existsSync(file.path)) {
                fs.unlinkSync(file.path);
            }
        } catch (_) {
            // Ignore cleanup failure
        }
    }
};

const cleanupUploadOnError = (req, res, next) => {
    res.on('finish', () => {
        if (res.statusCode >= 400 && req.file) {
            unlinkUploadedFile(req.file);
        }
    });
    next();
};

// 1. GET Semua Produk (Authenticated, exclude soft-deleted)
router.get('/', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT p.id, p.code, p.name, p.category_id as categoryId,
                   p.buy_price as buyPrice, p.sell_price as sellPrice,
                   p.stock, p.min_stock as minStock, p.unit, p.type, p.emoji, p.image,
                   p.material_id as materialId, p.material_qty as materialQty,
                   p.updated_at as updatedAt,
                   m.nama_bahan as materialName, m.stok_saat_ini as materialStock, m.satuan as materialUnit,
                   c.name as category_name, c.emoji as category_emoji
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN materials m ON p.material_id = m.id
            WHERE COALESCE(p.is_deleted, 0) = 0
            ORDER BY p.name ASC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Gagal memuat produk' });
    }
});

// 1b. GET Produk (Publik untuk Landing Page - Standalone & SaaS Aware)
router.get('/public', async (req, res) => {
    try {
        const { mode } = getConfigState();
        let targetDb;

        if (mode === 'standalone') {
            targetDb = await getActivePool(req);
        } else {
            const shopId = req.query.shopId || req.header('X-Shop-Id') || 'default';
            const shop = await TenantManager.getShopDBName(shopId);
            if (!shop || !shop.dbName) {
                return res.status(404).json({ message: 'Toko tidak ditemukan.' });
            }
            targetDb = getTenantPool(shop.dbName);
        }

        const [rows] = await targetDb.query(`
            SELECT p.id, p.code, p.name, p.category_id as categoryId,
                   p.sell_price as sellPrice,
                   p.stock, p.unit, p.type, p.emoji, p.image,
                   p.material_id as materialId, p.material_qty as materialQty,
                   c.name as category_name, c.emoji as category_emoji
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            WHERE COALESCE(p.is_deleted, 0) = 0
              AND (p.stock > 0 OR p.type = 'jasa')
            ORDER BY p.name ASC
        `);
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Gagal memuat katalog produk' });
    }
});

// 2. GET Kategori Produk
router.get('/categories', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query('SELECT * FROM categories ORDER BY name ASC');
        res.json(rows);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Gagal mengambil kategori' });
    }
});

// 2b. POST Tambah Kategori Produk Baru
router.post('/categories', verifyToken, requireRole(['kasir', 'admin']), validate(categorySchema), async (req, res) => {
    try {
        const { name, type, emoji } = req.body;
        const newId = 'cat-' + crypto.randomUUID();

        await req.db.query(
            'INSERT INTO categories (id, name, type, emoji) VALUES (?, ?, ?, ?)',
            [newId, name, type || 'barang', emoji || '📁']
        );
        res.status(201).json({
            message: 'Kategori berhasil ditambahkan!',
            id: newId,
            name,
            type: type || 'barang',
            emoji: emoji || '📁'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Gagal menambah kategori' });
    }
});

// 2c. PUT Update Kategori Produk
router.put('/categories/:id', verifyToken, requireRole(['kasir', 'admin']), validate(categorySchema), async (req, res) => {
    try {
        const { name, type, emoji } = req.body;
        const [result] = await req.db.query(
            'UPDATE categories SET name = ?, type = ?, emoji = ? WHERE id = ?',
            [name, type || 'barang', emoji || '📁', req.params.id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Kategori tidak ditemukan' });
        }

        res.json({
            message: 'Kategori berhasil diperbarui!',
            id: req.params.id,
            name,
            type: type || 'barang',
            emoji: emoji || '📁'
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Gagal memperbarui kategori' });
    }
});

// 2d. DELETE Kategori Produk
router.delete('/categories/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;
        const [existing] = await req.db.query('SELECT id FROM categories WHERE id = ?', [id]);
        if (existing.length === 0) {
            return res.status(404).json({ message: 'Kategori tidak ditemukan' });
        }

        const [refs] = await req.db.query(
            'SELECT COUNT(*) AS cnt FROM products WHERE category_id = ? AND COALESCE(is_deleted, 0) = 0',
            [id]
        );
        if (Number(refs[0]?.cnt || 0) > 0) {
            return res.status(409).json({
                message: 'Kategori tidak dapat dihapus karena masih digunakan oleh produk aktif'
            });
        }

        await req.db.query(
            'UPDATE products SET category_id = NULL WHERE category_id = ? AND COALESCE(is_deleted, 0) = 1',
            [id]
        );
        const [result] = await req.db.query('DELETE FROM categories WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Kategori tidak ditemukan' });
        }

        res.json({ message: 'Kategori berhasil dihapus!' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Gagal menghapus kategori' });
    }
});

// Shared Stock Opname Handler
const handleStockOpname = async (req, res, productId) => {
    const { actualStock, notes } = req.body;
    const connection = await req.db.getConnection();
    let txStarted = false;

    try {
        await connection.beginTransaction();
        txStarted = true;

        const [rows] = await connection.query(
            'SELECT stock, name FROM products WHERE id = ? AND COALESCE(is_deleted, 0) = 0',
            [productId]
        );
        if (rows.length === 0) {
            await connection.rollback();
            txStarted = false;
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }

        const systemStock = Number(rows[0].stock || 0);
        const diff = actualStock - systemStock;

        if (diff === 0) {
            await connection.rollback();
            txStarted = false;
            return res.json({ message: 'Stok sudah sesuai, tidak ada selisih.', actualStock, diff: 0 });
        }

        await connection.query(
            'UPDATE products SET stock = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [actualStock, productId]
        );

        await connection.query(
            `INSERT INTO stock_movements (product_id, type, qty, reference, notes, date, created_at)
             VALUES (?, 'adjust', ?, 'Opname', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [productId, diff, notes || `Penyesuaian stok opname (${systemStock} -> ${actualStock})`]
        );

        await connection.query(
            'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [req.user.id, req.user.name, 'STOK_OPNAME', 'Product', `Opname ${rows[0].name}: Fisik ${actualStock} (Selisih ${diff})`, req.ip || null]
        );

        await connection.commit();
        txStarted = false;

        const { checkCriticalStock } = require('../utils/notificationHelper');
        checkCriticalStock(req.db, productId).catch((err) => console.error('Stock check error:', err));

        return res.json({ message: 'Stok Opname berhasil disimpan', actualStock, diff });
    } catch (error) {
        if (txStarted) {
            try { await connection.rollback(); } catch (_) {}
        }
        console.error('Stock opname error:', error);
        return res.status(500).json({ message: 'Gagal melakukan stok opname' });
    } finally {
        connection.release();
    }
};

// 8b. GET Histori Barang Rusak (must be before /:id)
router.get('/damaged', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT sm.id, sm.product_id, sm.type, sm.qty, sm.reference, sm.notes,
                   COALESCE(sm.date, sm.created_at) AS effective_date,
                   sm.created_at,
                   p.name AS productName, p.unit
            FROM stock_movements sm
            JOIN products p ON sm.product_id = p.id
            WHERE sm.reference = 'Barang Rusak'
            ORDER BY COALESCE(sm.date, sm.created_at) DESC, sm.id DESC
            LIMIT 100
        `);
        const mapped = rows.map((r) => ({
            ...r,
            date: r.effective_date,
            createdAt: r.effective_date,
            quantity: r.qty,
            note: r.notes
        }));
        res.json(mapped);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Gagal mengambil histori barang rusak' });
    }
});

// 6b. POST Stock Opname Alias (StockOpnameModal.jsx)
router.post('/stock-opname', verifyToken, requireRole(['admin', 'kasir', 'operator']), validate(stockOpnameBodySchema), async (req, res) => {
    return handleStockOpname(req, res, req.body.productId);
});

// 8. POST Import Produk (Bulk)
router.post('/import', verifyToken, requireRole(['admin']), validate(importProductsSchema), async (req, res) => {
    const { items } = req.body;
    const connection = await req.db.getConnection();
    let txStarted = false;

    try {
        await connection.beginTransaction();
        txStarted = true;

        for (const item of items) {
            const { code, name, category, buyPrice, sellPrice, stock, minStock, unit } = item;
            const productCode = code || ('PRD-' + crypto.randomUUID().slice(0, 8).toUpperCase());

            let finalCategoryId = null;
            if (category) {
                const [cats] = await connection.query(
                    'SELECT id FROM categories WHERE name = ? OR id = ?',
                    [category, category]
                );
                if (cats.length > 0) {
                    finalCategoryId = cats[0].id;
                } else {
                    const newCatId = 'cat-' + crypto.randomUUID();
                    await connection.query(
                        'INSERT INTO categories (id, name, type, emoji) VALUES (?, ?, ?, ?)',
                        [newCatId, category, 'barang', '📦']
                    );
                    finalCategoryId = newCatId;
                }
            }

            const [existing] = await connection.query('SELECT id FROM products WHERE code = ?', [productCode]);
            if (existing.length > 0) {
                await connection.query(`
                    UPDATE products
                    SET name = ?, category_id = ?, buy_price = ?, sell_price = ?,
                        stock = ?, min_stock = ?, unit = ?, is_deleted = 0, updated_at = CURRENT_TIMESTAMP
                    WHERE code = ?
                `, [name, finalCategoryId, buyPrice || 0, sellPrice || 0, stock || 0, minStock || 0, unit || 'pcs', productCode]);
            } else {
                const newId = 'p-' + crypto.randomUUID();
                await connection.query(`
                    INSERT INTO products
                    (id, code, name, category_id, buy_price, sell_price, stock, min_stock, unit, type, emoji, is_deleted, updated_at)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'barang', '📦', 0, CURRENT_TIMESTAMP)
                `, [newId, productCode, name, finalCategoryId, buyPrice || 0, sellPrice || 0, stock || 0, minStock || 0, unit || 'pcs']);
            }
        }

        await connection.commit();
        txStarted = false;
        res.json({ message: `Berhasil mengimpor ${items.length} produk` });
    } catch (error) {
        if (txStarted) {
            try { await connection.rollback(); } catch (_) {}
        }
        console.error('Import error:', error);
        res.status(500).json({ message: 'Gagal mengimpor data produk' });
    } finally {
        connection.release();
    }
});

// 9. POST Lapor Barang Rusak
router.post('/report-damaged', verifyToken, requireRole(['admin', 'kasir', 'operator']), validate(reportDamagedSchema), async (req, res) => {
    const { productId, qty, notes } = req.body;
    const connection = await req.db.getConnection();
    let txStarted = false;

    try {
        await connection.beginTransaction();
        txStarted = true;

        const [rows] = await connection.query(
            'SELECT stock, name FROM products WHERE id = ? AND COALESCE(is_deleted, 0) = 0',
            [productId]
        );
        if (rows.length === 0) {
            await connection.rollback();
            txStarted = false;
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }

        const currentStock = Number(rows[0].stock || 0);
        if (currentStock < qty) {
            await connection.rollback();
            txStarted = false;
            return res.status(409).json({ message: `Stok tidak mencukupi (Tersedia: ${currentStock})` });
        }

        await connection.query(
            'UPDATE products SET stock = stock - ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
            [qty, productId]
        );

        await connection.query(
            `INSERT INTO stock_movements (product_id, type, qty, reference, notes, date, created_at)
             VALUES (?, 'out', ?, 'Barang Rusak', ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
            [productId, qty, notes || 'Dilaporkan rusak']
        );

        await connection.query(
            'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [req.user.id, req.user.name, 'REPORT_DAMAGED', 'Product', `Lapor ${rows[0].name} Rusak: ${qty} unit`, req.ip || null]
        );

        await connection.commit();
        txStarted = false;
        res.json({ message: 'Laporan barang rusak berhasil disimpan', productId, qty });
    } catch (error) {
        if (txStarted) {
            try { await connection.rollback(); } catch (_) {}
        }
        console.error('Damaged goods error:', error);
        res.status(500).json({ message: 'Gagal melaporkan barang rusak' });
    } finally {
        connection.release();
    }
});

// 1c. GET Single Produk (must be after static routes)
router.get('/:id', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(`
            SELECT p.id, p.code, p.name, p.category_id as categoryId,
                   p.buy_price as buyPrice, p.sell_price as sellPrice,
                   p.stock, p.min_stock as minStock, p.unit, p.type, p.emoji, p.image,
                   p.material_id as materialId, p.material_qty as materialQty,
                   p.updated_at as updatedAt,
                   m.nama_bahan as materialName, m.stok_saat_ini as materialStock, m.satuan as materialUnit,
                   c.name as category_name, c.emoji as category_emoji
            FROM products p
            LEFT JOIN categories c ON p.category_id = c.id
            LEFT JOIN materials m ON p.material_id = m.id
            WHERE p.id = ? AND COALESCE(p.is_deleted, 0) = 0
        `, [req.params.id]);

        if (rows.length === 0) {
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }
        res.json(rows[0]);
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Gagal memuat detail produk' });
    }
});

// 7. GET Stock History
router.get('/:id/history', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query(
            `SELECT id, product_id, type, qty, reference, notes,
                    COALESCE(date, created_at) AS date,
                    created_at
             FROM stock_movements
             WHERE product_id = ?
             ORDER BY COALESCE(date, created_at) DESC, id DESC
             LIMIT 100`,
            [req.params.id]
        );
        res.json(rows);
    } catch (error) {
        res.status(500).json({ message: 'Gagal mengambil history stok' });
    }
});

// 6. POST Stok Opname (Individual)
router.post('/:id/opname', verifyToken, requireRole(['admin', 'kasir', 'operator']), validate(opnameSchema), async (req, res) => {
    return handleStockOpname(req, res, req.params.id);
});

// 3. POST Tambah Produk Baru
router.post('/', verifyToken, requireRole(['kasir', 'admin']), handleSingleUpload('image'), cleanupUploadOnError, validate(productSchema), async (req, res) => {
    try {
        const {
            code, name, categoryId, buyPrice, sellPrice, stock, minStock,
            unit, emoji, type, materialId, material_id, materialQty, material_qty
        } = req.body;
        const imageUrl = req.file ? `/uploads/products/${req.file.filename}` : null;
        const productType = type === 'jasa' ? 'jasa' : 'barang';
        const targetMaterialId = materialId || material_id || null;
        const targetMaterialQty = Number(materialQty ?? material_qty) || 1.0;

        const [existing] = await req.db.query('SELECT id FROM products WHERE code = ?', [code]);
        if (existing.length > 0) {
            unlinkUploadedFile(req.file);
            return res.status(409).json({ message: 'Kode produk ini sudah dipakai!' });
        }

        const newId = 'p-' + crypto.randomUUID();
        const resolvedEmoji = emoji || (productType === 'jasa' ? '🛠️' : '📦');
        const resolvedStock = productType === 'jasa' ? 999999 : stock;

        await req.db.query(`
            INSERT INTO products
            (id, code, name, category_id, buy_price, sell_price, stock, min_stock, unit, type, emoji, image, material_id, material_qty, is_deleted, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, CURRENT_TIMESTAMP)
        `, [
            newId, code, name, categoryId || null, buyPrice, sellPrice,
            resolvedStock, minStock, unit, productType, resolvedEmoji,
            imageUrl, targetMaterialId, targetMaterialQty
        ]);

        await logActivity(req.user.id, 'CREATE_PRODUCT', name, `Tambah ${productType}: ${name} (${code})`, req.ip, req.user.name);

        res.status(201).json({ message: 'Produk berhasil ditambahkan!', id: newId, image: imageUrl });
    } catch (error) {
        unlinkUploadedFile(req.file);
        console.error(error);
        res.status(500).json({ message: 'Gagal menyimpan produk' });
    }
});

// 4. PUT Update Produk
router.put('/:id', verifyToken, requireRole(['kasir', 'admin']), handleSingleUpload('image'), cleanupUploadOnError, validate(productSchema), async (req, res) => {
    try {
        const { id } = req.params;
        const {
            code, name, categoryId, buyPrice, sellPrice, stock, minStock,
            unit, emoji, type, materialId, material_id, materialQty, material_qty
        } = req.body;
        const imageUrl = req.file ? `/uploads/products/${req.file.filename}` : null;
        const productType = type === 'jasa' ? 'jasa' : 'barang';
        const targetMaterialId = materialId || material_id || null;
        const targetMaterialQty = Number(materialQty ?? material_qty) || 1.0;

        const [currentRows] = await req.db.query(
            'SELECT id, emoji FROM products WHERE id = ? AND COALESCE(is_deleted, 0) = 0',
            [id]
        );
        if (currentRows.length === 0) {
            unlinkUploadedFile(req.file);
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }

        const [existing] = await req.db.query('SELECT id FROM products WHERE code = ? AND id != ?', [code, id]);
        if (existing.length > 0) {
            unlinkUploadedFile(req.file);
            return res.status(409).json({ message: 'Kode produk sudah dipakai oleh produk lain!' });
        }

        const nextEmoji = emoji !== undefined ? emoji : currentRows[0].emoji;
        const resolvedStock = productType === 'jasa' ? 999999 : stock;

        let query = `
            UPDATE products
            SET code = ?, name = ?, category_id = ?, buy_price = ?, sell_price = ?,
                stock = ?, min_stock = ?, unit = ?, type = ?, emoji = ?,
                material_id = ?, material_qty = ?, updated_at = CURRENT_TIMESTAMP
        `;
        const params = [
            code, name, categoryId || null, buyPrice, sellPrice,
            resolvedStock, minStock, unit, productType, nextEmoji,
            targetMaterialId, targetMaterialQty
        ];

        if (imageUrl) {
            query += ', image = ?';
            params.push(imageUrl);
        }

        query += ' WHERE id = ? AND COALESCE(is_deleted, 0) = 0';
        params.push(id);

        const [result] = await req.db.query(query, params);
        if (result.affectedRows === 0) {
            unlinkUploadedFile(req.file);
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }

        await logActivity(req.user.id, 'UPDATE_PRODUCT', name, `Update ${productType}: ${name}`, req.ip, req.user.name);

        res.json({ message: 'Produk berhasil diperbarui!', image: imageUrl });
    } catch (error) {
        unlinkUploadedFile(req.file);
        console.error(error);
        res.status(500).json({ message: 'Gagal update produk' });
    }
});

// 5. DELETE Hapus Produk (Soft-Delete)
router.delete('/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;
        const [prodArr] = await req.db.query(
            'SELECT name FROM products WHERE id = ? AND COALESCE(is_deleted, 0) = 0',
            [id]
        );
        if (prodArr.length === 0) {
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }

        const productName = prodArr[0].name;
        const [result] = await req.db.query(
            'UPDATE products SET is_deleted = 1, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND COALESCE(is_deleted, 0) = 0',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({ message: 'Produk tidak ditemukan' });
        }

        await logActivity(req.user.id, 'DELETE_PRODUCT', productName, `Hapus produk ID: ${id}`, req.ip, req.user.name);

        res.json({ message: 'Produk berhasil dihapus!' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Gagal menghapus produk' });
    }
});

module.exports = router;
