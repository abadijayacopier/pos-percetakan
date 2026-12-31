'use strict';

const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const { sqlGreatestZero, getConfigState } = require('../config/database');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { transactionPaySchema } = require('../validations/transactionPaySchema');
const {
    createTransactionSchema,
    updateTransactionSchema,
    fotocopyPriceUpdateSchema,
    fotocopyPriceBulkSchema
} = require('../validations/transactionSchema');
const { sendInvoiceNotification, checkCriticalStock } = require('../utils/notificationHelper');
const {
    getJakartaDateString,
    getJakartaTimestamp,
    getJakartaDayBounds
} = require('../utils/timezone');

const MANUAL_ID_PREFIX_RE = /^(fc|jilid|print|dig|srv|banner|restored)-/i;

class HttpError extends Error {
    constructor(status, message) {
        super(message);
        this.status = status;
    }
}

function isManualPrefixId(id) {
    return Boolean(id && MANUAL_ID_PREFIX_RE.test(String(id)));
}

function mapTransactionRow(t, items = []) {
    return {
        ...t,
        invoiceNo: t.invoice_no || t.invoiceNo,
        invoiceNumber: t.invoice_no || t.invoiceNo,
        customerId: t.customer_id ?? t.customerId ?? null,
        customerName: t.customer_name || t.customerName,
        customerPhone: t.customer_wa || t.customerPhone,
        customerWa: t.customer_wa || t.customerPhone,
        userName: t.user_name || t.userName,
        paymentType: t.payment_type || t.paymentType,
        taxAmount: Number(t.tax_amount ?? t.taxAmount ?? 0),
        changeAmount: Number(t.change_amount ?? t.changeAmount ?? 0),
        paidAmount: Number(t.paid ?? 0),
        shiftId: t.shift_id ?? null,
        dpTaskId: t.dp_task_id ?? null,
        spkId: t.spk_id ?? null,
        createdAt: t.date,
        items
    };
}

function detectPaperKeyword(name, paperMeta) {
    const itemName = String(name || '').toUpperCase();
    const metaPaper = String(paperMeta || '').toUpperCase();
    if (itemName.includes('F4') || metaPaper.includes('F4')) return '%F4%';
    if (itemName.includes('A4') || metaPaper.includes('A4')) return '%A4%';
    if (itemName.includes('A3') || metaPaper.includes('A3')) return '%A3%';
    return null;
}

async function resolveAuthoritativeItem(conn, item, reqUser, topLevelOverride) {
    const isOverrideRequested = Boolean(item.price_override || topLevelOverride);
    if (isOverrideRequested && reqUser.role !== 'admin') {
        throw new HttpError(403, 'Hanya admin yang diizinkan melakukan override harga manual');
    }

    const hasManualPrefix = isManualPrefixId(item.product_id);
    const candidateProductId = item.product_id && !hasManualPrefix ? item.product_id : null;
    let prod = null;
    let unitPrice;
    let designCost = Number(item.design_cost || 0);
    let dpWidth = null;
    let dpHeight = null;

    if (candidateProductId) {
        const [pRows] = await conn.query(
            'SELECT id, name, type, sell_price, stock, material_id, material_qty FROM products WHERE id = ? AND COALESCE(is_deleted, 0) = 0',
            [candidateProductId]
        );
        if (pRows.length === 0) {
            throw new HttpError(404, `Produk tidak ditemukan: ${item.name || candidateProductId}`);
        }
        prod = pRows[0];
        unitPrice = Number(prod.sell_price || 0);

        const [tierRules] = await conn.query(
            `SELECT harga_per_unit_akhir, diskon_persen
             FROM tiered_pricing_rules
             WHERE product_id = ? AND min_kuantitas <= ? AND (max_kuantitas IS NULL OR max_kuantitas >= ?)
             ORDER BY urutan_tier DESC LIMIT 1`,
            [prod.id, item.qty, item.qty]
        );
        if (tierRules.length > 0 && Number(tierRules[0].harga_per_unit_akhir) >= 0) {
            unitPrice = Number(tierRules[0].harga_per_unit_akhir);
        }

        if (isOverrideRequested && item.unit_price !== undefined) {
            unitPrice = Number(item.unit_price);
        }
    } else if (item.fotocopy_id || item.type === 'fotocopy' || (item.meta && item.meta.paper)) {
        let fc = null;
        if (item.fotocopy_id) {
            const [fcRows] = await conn.query('SELECT * FROM fotocopy_prices WHERE id = ?', [item.fotocopy_id]);
            if (fcRows.length > 0) fc = fcRows[0];
        } else if (item.meta?.paper && item.meta?.color && item.meta?.side !== undefined) {
            const [fcRows] = await conn.query(
                'SELECT * FROM fotocopy_prices WHERE LOWER(paper) = LOWER(?) AND LOWER(color) = LOWER(?) AND side = ? LIMIT 1',
                [String(item.meta.paper), String(item.meta.color), String(item.meta.side)]
            );
            if (fcRows.length > 0) fc = fcRows[0];
        }

        if (fc) {
            unitPrice = (isOverrideRequested && item.unit_price !== undefined)
                ? Number(item.unit_price)
                : Number(fc.price || 0);
        } else if (item.unit_price !== undefined) {
            unitPrice = Number(item.unit_price);
        } else {
            throw new HttpError(400, `Harga fotocopy tidak ditemukan untuk item: ${item.name}`);
        }
    } else if (item.material_id || (item.meta?.materialId && !item.meta?.taskId)) {
        const targetMatId = item.material_id || item.meta.materialId;
        const [matRows] = await conn.query(
            'SELECT id, nama_bahan, satuan, harga_jual, stok_saat_ini FROM materials WHERE id = ? AND is_active = 1',
            [targetMatId]
        );
        if (matRows.length === 0) {
            throw new HttpError(404, `Bahan tidak ditemukan: ${targetMatId}`);
        }
        const mat = matRows[0];
        const w = Number(item.width ?? item.meta?.width ?? 0);
        const h = Number(item.height ?? item.meta?.height ?? 0);
        const isLembar = Boolean(item.meta?.isLembar);
        const area = (w > 0 && h > 0 && !isLembar) ? w * h : 1;

        unitPrice = (isOverrideRequested && item.unit_price !== undefined)
            ? Number(item.unit_price)
            : Number(mat.harga_jual || 0) * area;
    } else if (item.meta?.materialId && item.meta?.taskId) {
        const [matRows] = await conn.query(
            'SELECT id, nama_bahan, satuan, harga_jual, stok_saat_ini FROM materials WHERE id = ? AND is_active = 1',
            [item.meta.materialId]
        );
        const [dpRows] = await conn.query(
            'SELECT id, dimensions_w, dimensions_h, material_price, design_price FROM dp_tasks WHERE id = ?',
            [item.meta.taskId]
        );
        const dp = dpRows[0] || null;
        if (dp) {
            dpWidth = dp.dimensions_w ?? null;
            dpHeight = dp.dimensions_h ?? null;
        }
        if (matRows.length > 0 && Number(matRows[0].harga_jual || 0) > 0) {
            const w = Number(item.width ?? item.meta?.width ?? dp?.dimensions_w ?? 0);
            const h = Number(item.height ?? item.meta?.height ?? dp?.dimensions_h ?? 0);
            const isLembar = Boolean(item.meta?.isLembar);
            const area = (w > 0 && h > 0 && !isLembar) ? w * h : 1;
            unitPrice = (isOverrideRequested && item.unit_price !== undefined)
                ? Number(item.unit_price)
                : Number(matRows[0].harga_jual) * area;
            if (designCost === 0 && dp && Number(dp.design_price || 0) > 0) {
                designCost = Number(dp.design_price);
            }
        } else if (item.unit_price !== undefined) {
            unitPrice = Number(item.unit_price);
        } else {
            throw new HttpError(400, `Harga satuan wajib diisi untuk item: ${item.name}`);
        }
    } else if (hasManualPrefix && (item.type === 'barang' || item.type === 'atk')) {
        const [pRows] = await conn.query(
            'SELECT id, name, type, sell_price, stock, material_id, material_qty FROM products WHERE id = ? AND COALESCE(is_deleted, 0) = 0',
            [item.product_id]
        );
        if (pRows.length > 0) {
            prod = pRows[0];
            unitPrice = Number(prod.sell_price || 0);
            const [tierRules] = await conn.query(
                `SELECT harga_per_unit_akhir, diskon_persen
                 FROM tiered_pricing_rules
                 WHERE product_id = ? AND min_kuantitas <= ? AND (max_kuantitas IS NULL OR max_kuantitas >= ?)
                 ORDER BY urutan_tier DESC LIMIT 1`,
                [prod.id, item.qty, item.qty]
            );
            if (tierRules.length > 0 && Number(tierRules[0].harga_per_unit_akhir) >= 0) {
                unitPrice = Number(tierRules[0].harga_per_unit_akhir);
            }
            if (isOverrideRequested && item.unit_price !== undefined) {
                unitPrice = Number(item.unit_price);
            }
        } else {
            if (reqUser.role !== 'admin') {
                throw new HttpError(403, `Item barang dengan ID manual tidak diizinkan tanpa override admin: ${item.product_id}`);
            }
            if (!isOverrideRequested) {
                throw new HttpError(400, `Produk tidak ditemukan: ${item.name || item.product_id}`);
            }
            if (item.unit_price === undefined) {
                throw new HttpError(400, `Harga satuan wajib diisi untuk item: ${item.name}`);
            }
            unitPrice = Number(item.unit_price);
        }
    } else {
        if (item.unit_price === undefined) {
            throw new HttpError(400, `Harga satuan wajib diisi untuk item custom: ${item.name}`);
        }
        unitPrice = Number(item.unit_price);
    }

    const lineDiscount = Number(item.discount || 0);
    const lineSubtotal = Math.max(0, Math.round(unitPrice * item.qty + designCost - lineDiscount));

    return {
        ...item,
        product_id: prod ? prod.id : null,
        prod,
        _dpWidth: dpWidth,
        _dpHeight: dpHeight,
        unit_price: unitPrice,
        design_cost: designCost,
        discount: lineDiscount,
        subtotal: lineSubtotal
    };
}

async function computeTaxAmount(conn, taxableAmount, requestedTaxRate, reqUser) {
    const [taxRows] = await conn.query(
        'SELECT `key`, `value` FROM settings WHERE `key` IN (?, ?)',
        ['tax_enabled', 'tax_percentage']
    );
    const taxMap = Object.fromEntries(taxRows.map((r) => [r.key, r.value]));
    const taxEnabled = taxMap.tax_enabled === 'true';
    const rawPercent = taxMap.tax_percentage !== undefined ? parseFloat(taxMap.tax_percentage) : 11;
    const storeTaxPercent = Number.isFinite(rawPercent) ? rawPercent : 11;

    if (requestedTaxRate !== undefined && requestedTaxRate !== null) {
        const rate = Number(requestedTaxRate);
        if (taxEnabled && reqUser?.role !== 'admin' && Math.abs(rate - storeTaxPercent) > 0.0001) {
            throw new HttpError(403, 'Hanya admin yang diizinkan mengubah tarif PPN saat PPN toko aktif');
        }
        return Math.round(taxableAmount * (rate / 100));
    }

    if (taxEnabled) {
        return Math.round(taxableAmount * (storeTaxPercent / 100));
    }
    return 0;
}

async function resolveTransactionFinancials(conn, items, payload, reqUser, existingTrx = null) {
    const resolvedItems = [];
    for (const item of items) {
        const resolved = await resolveAuthoritativeItem(conn, item, reqUser, payload.price_override);
        resolvedItems.push(resolved);
    }

    const subtotal = resolvedItems.reduce((sum, item) => sum + item.subtotal, 0);
    const discountType = payload.discount_type || 'fixed';
    const discountValue = Number(payload.discount_value ?? 0);

    let discount = 0;
    if (discountType === 'percent' || discountType === 'percentage') {
        discount = Math.round(subtotal * (discountValue / 100));
    } else {
        discount = Math.round(discountValue);
    }
    discount = Math.min(subtotal, Math.max(0, discount));

    const taxableAmount = Math.max(0, subtotal - discount);
    const taxAmount = await computeTaxAmount(conn, taxableAmount, payload.tax_rate, reqUser);

    const total = Math.max(0, subtotal - discount + taxAmount);
    const paid = payload.paid_amount !== undefined
        ? Math.max(0, Math.round(Number(payload.paid_amount)))
        : (existingTrx ? Math.max(0, Math.round(Number(existingTrx.paid || 0))) : 0);

    let status = payload.status;
    if (!status) {
        if (existingTrx?.status === 'pending' && (payload.paid_amount === undefined || paid === 0)) {
            status = 'pending';
        } else {
            status = paid >= total ? 'paid' : 'debt';
        }
    }
    if (status === 'paid' && paid < total) {
        throw new HttpError(400, 'Status lunas tidak valid karena jumlah bayar kurang dari total tagihan');
    }

    const changeAmount = (status === 'pending' || status === 'void')
        ? 0
        : Math.max(0, paid - total);

    return {
        resolvedItems,
        subtotal,
        discount,
        taxAmount,
        total,
        paid,
        changeAmount,
        status
    };
}

async function deductStockForItems(conn, resolvedItems, invoiceNo, trxId, userId, nowJakarta) {
    const touchedProductIds = new Set();

    for (const item of resolvedItems) {
        const prod = item.prod;

        if (prod && prod.type !== 'jasa') {
            const [currRows] = await conn.query(
                'SELECT id, name, stock, type FROM products WHERE id = ? AND COALESCE(is_deleted, 0) = 0',
                [prod.id]
            );
            if (currRows.length === 0) {
                throw new HttpError(404, `Produk tidak ditemukan: ${item.name}`);
            }
            const currentStock = Number(currRows[0].stock || 0);
            if (currentStock < item.qty) {
                throw new HttpError(409, `Stok produk "${currRows[0].name}" tidak mencukupi (tersedia: ${currentStock}, diminta: ${item.qty})`);
            }

            const [upd] = await conn.query(
                `UPDATE products
                 SET stock = stock - ?, updated_at = CURRENT_TIMESTAMP
                 WHERE id = ? AND stock >= ? AND (type IS NULL OR type != 'jasa')`,
                [item.qty, prod.id, item.qty]
            );
            if (upd.affectedRows === 0) {
                throw new HttpError(409, `Stok produk "${currRows[0].name}" tidak mencukupi`);
            }

            await conn.query(
                `INSERT INTO stock_movements (product_id, type, qty, reference, notes, date, created_at)
                 VALUES (?, 'out', ?, ?, 'Penjualan POS', ?, ?)`,
                [prod.id, item.qty, invoiceNo, nowJakarta, nowJakarta]
            );
            touchedProductIds.add(prod.id);
        }

        // BOM / Material stock deduction
        let targetMaterialId = prod?.material_id || item.material_id || item.meta?.materialId || null;
        let isExplicitMaterial = Boolean(prod?.material_id || item.material_id || item.meta?.materialId);
        const targetMaterialQty = Number(prod?.material_qty || item.material_qty || 1);

        if (!targetMaterialId && (item.type === 'fotocopy' || (item.name && /fotocopy|fotokopi|print/i.test(item.name)))) {
            const paperKeyword = detectPaperKeyword(item.name, item.meta?.paper);
            if (paperKeyword) {
                const [foundMat] = await conn.query(
                    'SELECT id FROM materials WHERE is_active = 1 AND UPPER(nama_bahan) LIKE ? LIMIT 1',
                    [paperKeyword]
                );
                if (foundMat.length > 0) {
                    targetMaterialId = foundMat[0].id;
                }
            }
        }

        if (targetMaterialId) {
            const [matRows] = await conn.query(
                'SELECT id, nama_bahan, satuan, stok_saat_ini FROM materials WHERE id = ? AND is_active = 1',
                [targetMaterialId]
            );
            if (matRows.length === 0) {
                if (isExplicitMaterial) {
                    throw new HttpError(404, `Bahan tidak ditemukan: ${targetMaterialId}`);
                }
                continue;
            }

            const mat = matRows[0];
            const w = Number(item.width ?? item.meta?.width ?? item._dpWidth ?? 0);
            const h = Number(item.height ?? item.meta?.height ?? item._dpHeight ?? 0);
            const isLembar = Boolean(item.meta?.isLembar);
            const isAreaMaterial = !prod?.material_id
                && Boolean(item.material_id || item.meta?.materialId)
                && !isLembar
                && w > 0
                && h > 0;
            let unitsToDeduct = isAreaMaterial
                ? (w * h * item.qty)
                : (item.qty * targetMaterialQty);

            const normalizedSide = String(item.meta?.side ?? item.side ?? '').trim();
            const isDoubleSided = (
                normalizedSide === '2' ||
                (item.name && item.name.toLowerCase().includes('bolak-balik'))
            );
            const isPageInput = (
                String(item.meta?.inputMode ?? item.inputMode ?? '').trim().toLowerCase() === 'page'
            );
            if (isDoubleSided && isPageInput) {
                unitsToDeduct = Math.ceil(unitsToDeduct / 2);
            }

            let actualDeduct = unitsToDeduct;
            const matUnit = String(mat.satuan || 'lembar').toLowerCase();
            if (matUnit === 'rim') {
                actualDeduct = unitsToDeduct / 500;
            } else if (matUnit === 'box') {
                actualDeduct = unitsToDeduct / 2500;
            }

            const available = Number(mat.stok_saat_ini || 0);
            if (available < actualDeduct) {
                throw new HttpError(409, `Stok bahan "${mat.nama_bahan}" tidak mencukupi (tersedia: ${available}, dibutuhkan: ${actualDeduct})`);
            }

            const [matUpd] = await conn.query(
                `UPDATE materials
                 SET stok_saat_ini = stok_saat_ini - ?, updated_at = CURRENT_TIMESTAMP
                 WHERE id = ? AND stok_saat_ini >= ?`,
                [actualDeduct, targetMaterialId, actualDeduct]
            );
            if (matUpd.affectedRows === 0) {
                throw new HttpError(409, `Stok bahan "${mat.nama_bahan}" tidak mencukupi`);
            }

            await conn.query(
                `INSERT INTO material_movements (material_id, tipe, jumlah, satuan, referensi, catatan, user_id, tanggal, created_at)
                 VALUES (?, 'keluar', ?, ?, ?, ?, ?, ?, ?)`,
                [
                    targetMaterialId,
                    actualDeduct,
                    mat.satuan || 'lembar',
                    invoiceNo || trxId,
                    `Penjualan Kasir: ${item.name} (${unitsToDeduct})`,
                    userId || null,
                    nowJakarta,
                    nowJakarta
                ]
            );
        }
    }

    return Array.from(touchedProductIds);
}

async function restoreStockForTransaction(conn, trx, userId, nowJakarta, reasonLabel = 'Void Transaksi POS') {
    const [items] = await conn.query(
        'SELECT product_id, name, qty FROM transaction_details WHERE transaction_id = ?',
        [trx.id]
    );

    const prodMap = new Map();
    for (const item of items) {
        if (!item.product_id) continue;
        let prod = prodMap.get(item.product_id);
        if (prod === undefined) {
            const [pRows] = await conn.query(
                'SELECT id, type, material_id, material_qty FROM products WHERE id = ?',
                [item.product_id]
            );
            prod = pRows[0] || null;
            prodMap.set(item.product_id, prod);
        }

        if (!prod || prod.type !== 'jasa') {
            await conn.query(
                "UPDATE products SET stock = stock + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND (type IS NULL OR type != 'jasa')",
                [item.qty, item.product_id]
            );
            await conn.query(
                `INSERT INTO stock_movements (product_id, type, qty, reference, notes, date, created_at)
                 VALUES (?, 'in', ?, ?, ?, ?, ?)`,
                [item.product_id, item.qty, trx.invoice_no || trx.id, reasonLabel, nowJakarta, nowJakarta]
            );
        }
    }

    // Restore materials using exact net movement ledger when available
    const refKeys = [trx.invoice_no || trx.id, trx.id];
    const [netMmRows] = await conn.query(
        `SELECT material_id, MAX(satuan) AS satuan,
                SUM(CASE WHEN tipe = 'keluar' THEN jumlah WHEN tipe = 'masuk' THEN -jumlah ELSE 0 END) AS net_qty
         FROM material_movements
         WHERE referensi IN (?, ?)
         GROUP BY material_id`,
        refKeys
    );

    if (netMmRows.length > 0) {
        for (const mm of netMmRows) {
            const restoreAmt = Number(mm.net_qty || 0);
            if (restoreAmt <= 0) continue;

            await conn.query(
                'UPDATE materials SET stok_saat_ini = stok_saat_ini + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                [restoreAmt, mm.material_id]
            );
            await conn.query(
                `INSERT INTO material_movements (material_id, tipe, jumlah, satuan, referensi, catatan, user_id, tanggal, created_at)
                 VALUES (?, 'masuk', ?, ?, ?, ?, ?, ?, ?)`,
                [
                    mm.material_id,
                    restoreAmt,
                    mm.satuan || 'lembar',
                    trx.invoice_no || trx.id,
                    `${reasonLabel}: ${trx.invoice_no || trx.id}`,
                    userId || null,
                    nowJakarta,
                    nowJakarta
                ]
            );
        }
        return;
    }

    // Fallback for legacy transactions without material_movements rows
    for (const item of items) {
        const prod = item.product_id ? prodMap.get(item.product_id) : null;
        let targetMaterialId = prod?.material_id || null;
        const targetMaterialQty = Number(prod?.material_qty || 1);

        if (!targetMaterialId && item.name && /fotocopy|fotokopi|print/i.test(item.name)) {
            const paperKeyword = detectPaperKeyword(item.name);
            if (paperKeyword) {
                const [foundMat] = await conn.query(
                    'SELECT id FROM materials WHERE is_active = 1 AND UPPER(nama_bahan) LIKE ? LIMIT 1',
                    [paperKeyword]
                );
                if (foundMat.length > 0) targetMaterialId = foundMat[0].id;
            }
        }

        if (targetMaterialId) {
            const [matRows] = await conn.query('SELECT id, satuan FROM materials WHERE id = ?', [targetMaterialId]);
            if (matRows.length === 0) continue;
            const mat = matRows[0];
            let actualRestore = Number(item.qty || 0) * targetMaterialQty;
            const matUnit = String(mat.satuan || 'lembar').toLowerCase();
            if (matUnit === 'rim') actualRestore /= 500;
            else if (matUnit === 'box') actualRestore /= 2500;

            if (actualRestore > 0) {
                await conn.query(
                    'UPDATE materials SET stok_saat_ini = stok_saat_ini + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?',
                    [actualRestore, targetMaterialId]
                );
                await conn.query(
                    `INSERT INTO material_movements (material_id, tipe, jumlah, satuan, referensi, catatan, user_id, tanggal, created_at)
                     VALUES (?, 'masuk', ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        targetMaterialId,
                        actualRestore,
                        mat.satuan || 'lembar',
                        trx.invoice_no || trx.id,
                        `${reasonLabel}: ${item.name}`,
                        userId || null,
                        nowJakarta,
                        nowJakarta
                    ]
                );
            }
        }
    }
}

async function voidLinkedDpTasks(conn, trx, nowJakarta) {
    const dpIds = new Set();
    if (trx.dp_task_id) {
        dpIds.add(String(trx.dp_task_id));
    }
    const [detailRows] = await conn.query(
        'SELECT id FROM transaction_details WHERE transaction_id = ?',
        [trx.id]
    );
    for (const row of detailRows || []) {
        const idStr = String(row.id || '');
        if (idStr.startsWith('td-dp:')) {
            const parts = idStr.split(':');
            if (parts[1]) dpIds.add(parts[1]);
        }
    }
    if (dpIds.size === 0) return;

    const idList = Array.from(dpIds);
    const placeholders = idList.map(() => '?').join(',');
    await conn.query(
        `UPDATE dp_tasks SET status = 'batal', updated_at = ? WHERE id IN (${placeholders}) AND status NOT IN ('selesai', 'diambil')`,
        [nowJakarta, ...idList]
    );
}

async function reconcileCashFlowIn(conn, trxId, targetAmount, cfDate, description) {
    const [rows] = await conn.query(
        "SELECT id, date, amount FROM cash_flow WHERE reference_id = ? AND type = 'in' ORDER BY created_at ASC, id ASC",
        [trxId]
    );
    const currentSum = rows.reduce((s, r) => s + Number(r.amount || 0), 0);

    if (targetAmount <= 0) {
        if (rows.length > 0) {
            await conn.query("DELETE FROM cash_flow WHERE reference_id = ? AND type = 'in'", [trxId]);
        }
        return;
    }

    if (rows.length === 0) {
        const cfId = 'cf-' + crypto.randomUUID();
        await conn.query(
            `INSERT INTO cash_flow (id, date, type, category, amount, description, reference_id)
             VALUES (?, ?, 'in', 'Penjualan', ?, ?, ?)`,
            [cfId, cfDate, targetAmount, description, trxId]
        );
        return;
    }

    const sameAmount = Math.abs(currentSum - targetAmount) < 0.001;
    const allSameDate = rows.every((r) => String(r.date || '').slice(0, 10) === cfDate);
    if (sameAmount && allSameDate) {
        return;
    }

    if (rows.length === 1) {
        await conn.query('UPDATE cash_flow SET date = ?, amount = ?, description = ? WHERE id = ?', [
            cfDate,
            targetAmount,
            description,
            rows[0].id
        ]);
        return;
    }

    if (sameAmount && !allSameDate) {
        await conn.query("UPDATE cash_flow SET date = ? WHERE reference_id = ? AND type = 'in'", [cfDate, trxId]);
        return;
    }

    // Multiple prior cash_flow rows: consolidate cleanly to match targetAmount
    await conn.query("DELETE FROM cash_flow WHERE reference_id = ? AND type = 'in'", [trxId]);
    const cfId = 'cf-' + crypto.randomUUID();
    await conn.query(
        `INSERT INTO cash_flow (id, date, type, category, amount, description, reference_id)
         VALUES (?, ?, 'in', 'Penjualan', ?, ?, ?)`,
        [cfId, cfDate, targetAmount, description, trxId]
    );
}

// 1. GET Semua Transaksi
router.get('/', verifyToken, async (req, res) => {
    try {
        const { includeVoid, status } = req.query;
        let sql = 'SELECT * FROM transactions';
        const params = [];

        if (status) {
            sql += ' WHERE status = ?';
            params.push(status);
        } else if (includeVoid !== 'true') {
            sql += " WHERE COALESCE(status, '') NOT IN ('void', 'batal')";
        }
        sql += ' ORDER BY date DESC';

        const [rows] = await req.db.query(sql, params);
        const trxIds = rows ? rows.map((r) => r.id) : [];
        const detailsMap = {};

        if (trxIds.length > 0) {
            const placeholders = trxIds.map(() => '?').join(',');
            const [details] = await req.db.query(
                `SELECT * FROM transaction_details WHERE transaction_id IN (${placeholders})`,
                trxIds
            );

            for (const d of details || []) {
                const trxId = d.transaction_id;
                if (!detailsMap[trxId]) detailsMap[trxId] = [];
                detailsMap[trxId].push({
                    productId: d.product_id,
                    name: d.name,
                    qty: d.qty,
                    price: d.price,
                    subtotal: d.subtotal,
                    discount: d.discount,
                    note: d.note || ''
                });
            }
        }

        const result = (rows || []).map((t) => mapTransactionRow(t, detailsMap[t.id] || []));
        res.json(result);
    } catch (error) {
        console.error('[Transactions] Error:', error);
        res.status(500).json({ message: 'Gagal mengambil data transaksi' });
    }
});

// 1b. GET Transaksi Hari Ini (Asia/Jakarta UTC+7)
router.get('/history/today', verifyToken, async (req, res) => {
    try {
        const bounds = getJakartaDayBounds();
        const [rows] = await req.db.query(
            `SELECT * FROM transactions
             WHERE COALESCE(status, '') NOT IN ('void', 'batal')
               AND ((date >= ? AND date <= ?) OR date LIKE ?)
             ORDER BY date DESC`,
            [bounds.start, bounds.end, `${bounds.date}%`]
        );
        res.json(rows || []);
    } catch (error) {
        res.status(500).json({ message: 'Gagal memuat history hari ini' });
    }
});

// 2. GET Harga Fotocopy
router.get('/fotocopy-prices', verifyToken, async (req, res) => {
    try {
        const [rows] = await req.db.query('SELECT * FROM fotocopy_prices');
        res.json(rows);
    } catch (error) {
        console.error('GET /fotocopy-prices Error:', error);
        res.status(500).json({ message: 'Gagal memuat harga' });
    }
});

// 2b. PUT Update Harga Fotocopy
router.put('/fotocopy-prices/:id', verifyToken, requireRole(['admin', 'kasir']), validate(fotocopyPriceUpdateSchema), async (req, res) => {
    try {
        const { price, paper, color, side } = req.body;
        const [existing] = await req.db.query('SELECT * FROM fotocopy_prices WHERE id = ?', [req.params.id]);
        if (existing.length === 0) {
            return res.status(404).json({ message: 'Harga fotocopy tidak ditemukan' });
        }

        const nextPaper = paper ?? existing[0].paper;
        const nextColor = color ?? existing[0].color;
        const nextSide = side ?? existing[0].side;
        const label = `${nextPaper || ''} - ${nextColor === 'bw' ? 'B/W' : 'Warna'} - ${String(nextSide) === '1' ? '1 Sisi' : 'Bolak-balik'}`;

        await req.db.query(
            'UPDATE fotocopy_prices SET price = ?, paper = ?, color = ?, side = ?, label = ? WHERE id = ?',
            [price, nextPaper, nextColor, nextSide, label, req.params.id]
        );
        res.json({ message: 'Harga fotocopy diupdate!' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: 'Gagal update harga' });
    }
});

// 2c. POST Bulk Save Harga Fotocopy
router.post('/fotocopy-prices/bulk', verifyToken, requireRole(['admin']), validate(fotocopyPriceBulkSchema), async (req, res) => {
    const connection = await req.db.getConnection();
    let txStarted = false;
    try {
        const prices = req.body;
        await connection.beginTransaction();
        txStarted = true;

        await connection.query('DELETE FROM fotocopy_prices WHERE 1=1');

        for (const p of prices) {
            const id = p.id && String(p.id).startsWith('fc') ? p.id : `fc-${crypto.randomUUID()}`;
            const label = `${p.paper} - ${p.color === 'bw' ? 'B/W' : 'Warna'} - ${String(p.side) === '1' ? '1 Sisi' : 'Bolak-balik'}`;

            await connection.query(
                'INSERT INTO fotocopy_prices (id, paper, color, side, price, label) VALUES (?, ?, ?, ?, ?, ?)',
                [id, p.paper, p.color, p.side, p.price || 0, label]
            );
        }

        await connection.commit();
        txStarted = false;
        res.json({ message: 'Semua harga fotocopy berhasil disimpan!' });
    } catch (error) {
        if (txStarted) {
            try { await connection.rollback(); } catch (_) {}
        }
        console.error('Bulk Save Error:', error);
        res.status(500).json({ message: 'Gagal menyimpan harga' });
    } finally {
        connection.release();
    }
});

// 3. POST Transaksi Baru (POS Kasir / Checkout)
router.post('/', verifyToken, requireRole(['kasir', 'admin']), validate(createTransactionSchema), async (req, res) => {
    const connection = await req.db.getConnection();
    let txStarted = false;
    let touchedProductIds = [];

    try {
        await connection.beginTransaction();
        txStarted = true;

        const nowJakarta = getJakartaTimestamp();
        const trxDate = req.body.date ? getJakartaTimestamp(req.body.date) : nowJakarta;
        if (!trxDate) {
            await connection.rollback();
            txStarted = false;
            return res.status(400).json({ message: 'Format tanggal transaksi tidak valid' });
        }
        const cfDate = trxDate.slice(0, 10);

        const newTrxId = 'trx-' + crypto.randomUUID();
        const invoiceNo = req.body.invoice_no
            || `INV-${cfDate.replace(/-/g, '')}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

        const [dupInv] = await connection.query('SELECT id FROM transactions WHERE invoice_no = ?', [invoiceNo]);
        if (dupInv.length > 0) {
            await connection.rollback();
            txStarted = false;
            return res.status(409).json({ error: 'Nomor invoice sudah digunakan', message: 'Nomor invoice sudah digunakan' });
        }

        const validCustomerId = req.body.customer_id || null;
        if (validCustomerId) {
            const [custRows] = await connection.query('SELECT id FROM customers WHERE id = ?', [validCustomerId]);
            if (custRows.length === 0) {
                await connection.rollback();
                txStarted = false;
                return res.status(404).json({ message: 'Pelanggan tidak ditemukan' });
            }
        }

        let resolvedShiftId = req.body.shift_id || null;
        if (resolvedShiftId) {
            const [shiftRows] = await connection.query(
                "SELECT id, user_id, status FROM cashier_shifts WHERE id = ?",
                [resolvedShiftId]
            );
            if (shiftRows.length === 0) {
                await connection.rollback();
                txStarted = false;
                return res.status(404).json({ message: 'Shift kasir tidak ditemukan' });
            }
            if (shiftRows[0].user_id !== req.user.id && req.user.role !== 'admin') {
                await connection.rollback();
                txStarted = false;
                return res.status(403).json({ message: 'Anda tidak memiliki izin menggunakan shift kasir milik pengguna lain' });
            }
            if (shiftRows[0].status !== 'open') {
                await connection.rollback();
                txStarted = false;
                return res.status(409).json({ message: 'Shift kasir sudah ditutup' });
            }
        } else {
            const [openShifts] = await connection.query(
                "SELECT id FROM cashier_shifts WHERE user_id = ? AND status = 'open' ORDER BY opened_at DESC LIMIT 1",
                [req.user.id]
            );
            if (openShifts.length > 0) {
                resolvedShiftId = openShifts[0].id;
            }
        }

        const resolvedSpkId = req.body.spk_id || null;
        if (resolvedSpkId) {
            const [spkRows] = await connection.query('SELECT id FROM spk WHERE id = ?', [resolvedSpkId]);
            if (spkRows.length === 0) {
                await connection.rollback();
                txStarted = false;
                return res.status(404).json({ message: 'SPK tidak ditemukan' });
            }
        }

        let resolvedDpTaskId = req.body.dp_task_id || null;
        if (!resolvedDpTaskId) {
            const metaTask = req.body.items.find((i) => i.meta?.taskId)?.meta?.taskId;
            if (metaTask) resolvedDpTaskId = String(metaTask);
        }
        if (resolvedDpTaskId) {
            const [dpRows] = await connection.query('SELECT id FROM dp_tasks WHERE id = ?', [resolvedDpTaskId]);
            if (dpRows.length === 0) {
                await connection.rollback();
                txStarted = false;
                return res.status(404).json({ message: 'Tugas digital printing (dp_task) tidak ditemukan' });
            }
        }

        const financials = await resolveTransactionFinancials(connection, req.body.items, req.body, req.user);
        const {
            resolvedItems,
            subtotal,
            discount,
            taxAmount,
            total,
            paid,
            changeAmount,
            status
        } = financials;

        if (status !== 'void') {
            touchedProductIds = await deductStockForItems(
                connection,
                resolvedItems,
                invoiceNo,
                newTrxId,
                req.user.id,
                nowJakarta
            );
        }

        // Handle digital/service auto-task generation while linking dp_task_id (skip when void)
        if (status !== 'void' && status !== 'batal') {
            for (const item of resolvedItems) {
                if (item.type === 'digital') {
                    const orderId = 'ORD-' + crypto.randomUUID().slice(0, 8).toUpperCase();
                    await connection.query(
                        `INSERT INTO dp_tasks
                         (id, status, customerName, customerId, title, material_id, material_name,
                          dimensions_w, dimensions_h, material_price, design_price, type, qty, is_paid, created_at, updated_at)
                         VALUES (?, 'produksi', ?, ?, ?, ?, ?, ?, ?, ?, ?, 'digital', ?, ?, ?, ?)`,
                        [
                            orderId,
                            req.body.customer_name || 'Umum',
                            validCustomerId,
                            item.name,
                            item.material_id || item.meta?.materialId || null,
                            item.name,
                            item.width ?? item.meta?.width ?? null,
                            item.height ?? item.meta?.height ?? null,
                            item.unit_price,
                            item.design_cost || 0,
                            item.qty,
                            status === 'paid' ? 1 : 0,
                            nowJakarta,
                            nowJakarta
                        ]
                    );
                    item._createdDpTaskId = orderId;
                    if (!resolvedDpTaskId) {
                        resolvedDpTaskId = orderId;
                    }
                }

                if (item.type === 'service_order') {
                    const serviceNo = 'SVC-' + crypto.randomUUID().slice(0, 8).toUpperCase();
                    await connection.query(
                        `INSERT INTO service_orders
                         (service_no, customer_id, customer_name, machine_info, complaint, total_cost, status, technician_id, created_at, updated_at)
                         VALUES (?, ?, ?, ?, ?, ?, 'diterima', ?, ?, ?)`,
                        [
                            serviceNo,
                            validCustomerId,
                            req.body.customer_name || 'Umum',
                            item.meta?.device || 'Unknown Device',
                            item.meta?.issue || 'No description',
                            item.subtotal,
                            req.user.id,
                            nowJakarta,
                            nowJakarta
                        ]
                    );
                }
            }
        }

        await connection.query(
            `INSERT INTO transactions
             (id, invoice_no, date, customer_id, customer_name, customer_wa, user_id, user_name,
              type, subtotal, discount, tax_amount, total, paid, change_amount, payment_type, status, notes,
              shift_id, dp_task_id, spk_id)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                newTrxId,
                invoiceNo,
                trxDate,
                validCustomerId,
                req.body.customer_name || 'Umum',
                req.body.customer_wa || null,
                req.user.id,
                req.user.name || req.user.username || 'Kasir',
                req.body.type || 'pos',
                subtotal,
                discount,
                taxAmount,
                total,
                paid,
                changeAmount,
                req.body.payment_method || 'tunai',
                status,
                req.body.notes || null,
                resolvedShiftId,
                resolvedDpTaskId,
                resolvedSpkId
            ]
        );

        for (const item of resolvedItems) {
            const detailId = item._createdDpTaskId
                ? `td-dp:${item._createdDpTaskId}:${crypto.randomUUID().slice(0, 8)}`
                : 'td-' + crypto.randomUUID();
            await connection.query(
                `INSERT INTO transaction_details
                 (id, transaction_id, product_id, name, qty, price, subtotal, discount, note)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    detailId,
                    newTrxId,
                    item.product_id,
                    item.name,
                    item.qty,
                    item.unit_price,
                    item.subtotal,
                    item.discount || 0,
                    item.note || null
                ]
            );
        }

        const actualIncome = (status === 'pending' || status === 'void' || status === 'batal') ? 0 : Math.min(paid, total);
        if (actualIncome > 0) {
            const cashFlowId = 'cf-' + crypto.randomUUID();
            await connection.query(
                `INSERT INTO cash_flow (id, date, type, category, amount, description, reference_id)
                 VALUES (?, ?, 'in', 'Penjualan', ?, ?, ?)`,
                [cashFlowId, cfDate, actualIncome, `Penjualan ${req.body.type || 'pos'} - ${invoiceNo}`, newTrxId]
            );
        }

        if (validCustomerId && status !== 'void' && status !== 'batal') {
            await connection.query(
                'UPDATE customers SET total_trx = total_trx + 1, total_spend = total_spend + ? WHERE id = ?',
                [actualIncome, validCustomerId]
            );
        }

        await connection.query(
            'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [
                req.user.id,
                req.user.name || req.user.username || 'Kasir',
                'ADD_TRANSACTION',
                'Transaction',
                `Invoice ${invoiceNo} total ${total}`,
                req.ip || null
            ]
        ).catch(() => {});

        await connection.commit();
        txStarted = false;

        for (const pid of touchedProductIds) {
            checkCriticalStock(req.db, pid).catch((err) => console.error('Stock check error:', err));
        }

        if (status !== 'void' && status !== 'batal') {
            sendInvoiceNotification(
                {
                    id: newTrxId,
                    invoice_no: invoiceNo,
                    customer_name: req.body.customer_name || 'Umum',
                    customer_wa: req.body.customer_wa || null,
                    user_name: req.user.name || 'Kasir',
                    total,
                    paid
                },
                resolvedItems
            );
        }

        return res.status(201).json({
            message: 'Transaksi berhasil disimpan!',
            id: newTrxId,
            invoice_no: invoiceNo,
            invoiceNo,
            date: trxDate,
            subtotal,
            discount,
            tax_amount: taxAmount,
            total,
            paid,
            change_amount: changeAmount,
            status,
            shift_id: resolvedShiftId,
            dp_task_id: resolvedDpTaskId,
            spk_id: resolvedSpkId
        });
    } catch (error) {
        if (txStarted) {
            try { await connection.rollback(); } catch (_) {}
        }
        if (error instanceof HttpError) {
            return res.status(error.status).json({ error: error.message, message: error.message });
        }
        if (error && (error.code === 'ER_DUP_ENTRY' || String(error.message || '').includes('UNIQUE constraint'))) {
            return res.status(409).json({ error: 'Nomor invoice sudah digunakan', message: 'Nomor invoice sudah digunakan' });
        }
        console.error('Transaksi gagal:', error);
        return res.status(500).json({ message: 'Gagal menyimpan transaksi' });
    } finally {
        connection.release();
    }
});

// 5. Void / Delete Transaksi
router.delete('/:id', verifyToken, requireRole(['admin', 'kasir']), async (req, res) => {
    const connection = await req.db.getConnection();
    let txStarted = false;

    try {
        const { dialect } = getConfigState();
        const nowJakarta = getJakartaTimestamp();
        await connection.beginTransaction();
        txStarted = true;

        const [trxRows] = await connection.query('SELECT * FROM transactions WHERE id = ?', [req.params.id]);
        if (trxRows.length === 0) {
            await connection.rollback();
            txStarted = false;
            return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
        }
        const trx = trxRows[0];

        if (trx.status === 'void' || trx.status === 'batal') {
            await connection.rollback();
            txStarted = false;
            return res.status(409).json({ message: 'Transaksi sudah dibatalkan/void' });
        }

        await restoreStockForTransaction(connection, trx, req.user.id, nowJakarta, 'Void Transaksi POS');

        // Void ONLY the explicitly linked dp_tasks (trx.dp_task_id + auto-created td-dp:* lines)
        await voidLinkedDpTasks(connection, trx, nowJakarta);

        await connection.query('DELETE FROM cash_flow WHERE reference_id = ?', [trx.id]);

        if (trx.customer_id) {
            const prevIncome = (trx.status === 'pending' || trx.status === 'void' || trx.status === 'batal')
                ? 0
                : Math.min(Number(trx.paid || 0), Number(trx.total || 0));
            await connection.query(
                `UPDATE customers
                 SET total_trx = ${sqlGreatestZero('total_trx - 1', dialect)},
                     total_spend = ${sqlGreatestZero('total_spend - ?', dialect)}
                 WHERE id = ?`,
                [prevIncome, trx.customer_id]
            );
        }

        await connection.query('DELETE FROM transaction_details WHERE transaction_id = ?', [trx.id]);
        await connection.query('DELETE FROM transactions WHERE id = ?', [trx.id]);

        await connection.query(
            'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [
                req.user.id,
                req.user.name || req.user.username || 'Kasir',
                'delete_transaction',
                'Transaction',
                `Hapus & Void TRX ${trx.invoice_no || trx.id}`,
                req.ip || null
            ]
        ).catch(() => {});

        await connection.commit();
        txStarted = false;
        return res.json({ message: 'Transaksi berhasil dihapus dan stok dikembalikan!' });
    } catch (error) {
        if (txStarted) {
            try { await connection.rollback(); } catch (_) {}
        }
        console.error('DELETE /api/transactions/:id error:', error);
        return res.status(500).json({ message: 'Gagal menghapus transaksi' });
    } finally {
        connection.release();
    }
});

// 5b. Update Transaksi (Partial Receivables or Full Item Replacement)
router.put('/:id', verifyToken, requireRole(['admin', 'kasir']), validate(updateTransactionSchema), async (req, res) => {
    const connection = await req.db.getConnection();
    let txStarted = false;
    let touchedProductIds = [];

    try {
        const { dialect } = getConfigState();
        const nowJakarta = getJakartaTimestamp();
        await connection.beginTransaction();
        txStarted = true;

        const [trxRows] = await connection.query('SELECT * FROM transactions WHERE id = ?', [req.params.id]);
        if (trxRows.length === 0) {
            await connection.rollback();
            txStarted = false;
            return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
        }
        const trx = trxRows[0];

        if (trx.status === 'void' || trx.status === 'batal') {
            await connection.rollback();
            txStarted = false;
            return res.status(409).json({ message: 'Transaksi yang sudah void/batal tidak dapat diubah' });
        }

        const prevCustomerId = trx.customer_id || null;
        const prevWasVoid = (trx.status === 'void' || trx.status === 'batal');
        const prevIncome = (trx.status === 'pending' || prevWasVoid)
            ? 0
            : Math.min(Number(trx.paid || 0), Number(trx.total || 0));

        const nextCustomerId = req.body.customer_id !== undefined ? (req.body.customer_id || null) : prevCustomerId;
        if (nextCustomerId && nextCustomerId !== prevCustomerId) {
            const [custRows] = await connection.query('SELECT id FROM customers WHERE id = ?', [nextCustomerId]);
            if (custRows.length === 0) {
                await connection.rollback();
                txStarted = false;
                return res.status(404).json({ message: 'Pelanggan tidak ditemukan' });
            }
        }
        const nextCustomerName = req.body.customer_name !== undefined ? req.body.customer_name : trx.customer_name;
        const nextCustomerWa = req.body.customer_wa !== undefined ? req.body.customer_wa : trx.customer_wa;
        const nextPaymentMethod = req.body.payment_method !== undefined ? req.body.payment_method : trx.payment_type;
        const nextNotes = req.body.notes !== undefined ? req.body.notes : trx.notes;
        const nextDate = req.body.date ? getJakartaTimestamp(req.body.date) : trx.date;
        if (req.body.date && !nextDate) {
            await connection.rollback();
            txStarted = false;
            return res.status(400).json({ message: 'Format tanggal transaksi tidak valid' });
        }
        const cfDate = getJakartaDateString(nextDate) || getJakartaDateString();

        let subtotal = Number(trx.subtotal || 0);
        let discount = Number(trx.discount || 0);
        let taxAmount = Number(trx.tax_amount || 0);
        let total = Number(trx.total || 0);
        let paid = req.body.paid_amount !== undefined ? Math.max(0, Math.round(Number(req.body.paid_amount))) : Number(trx.paid || 0);
        let status = req.body.status || trx.status;

        if (Array.isArray(req.body.items) && req.body.items.length > 0) {
            if (status === 'void' || status === 'batal') {
                await voidLinkedDpTasks(connection, trx, nowJakarta);
            }
            await restoreStockForTransaction(connection, trx, req.user.id, nowJakarta, 'Edit Transaksi POS');
            await connection.query('DELETE FROM transaction_details WHERE transaction_id = ?', [trx.id]);

            const financials = await resolveTransactionFinancials(connection, req.body.items, req.body, req.user, trx);
            subtotal = financials.subtotal;
            discount = financials.discount;
            taxAmount = financials.taxAmount;
            total = financials.total;
            paid = financials.paid;
            status = financials.status;

            if (status !== 'void' && status !== 'batal') {
                touchedProductIds = await deductStockForItems(
                    connection,
                    financials.resolvedItems,
                    trx.invoice_no || trx.id,
                    trx.id,
                    req.user.id,
                    nowJakarta
                );
            }

            for (const item of financials.resolvedItems) {
                const detailId = 'td-' + crypto.randomUUID();
                await connection.query(
                    `INSERT INTO transaction_details
                     (id, transaction_id, product_id, name, qty, price, subtotal, discount, note)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [
                        detailId,
                        trx.id,
                        item.product_id,
                        item.name,
                        item.qty,
                        item.unit_price,
                        item.subtotal,
                        item.discount || 0,
                        item.note || null
                    ]
                );
            }
        } else {
            const hasDiscountUpdate = req.body.discount_value !== undefined;
            const hasTaxRateUpdate = req.body.tax_rate !== undefined && req.body.tax_rate !== null;

            if (hasDiscountUpdate) {
                const discountType = req.body.discount_type || 'fixed';
                const discountValue = Number(req.body.discount_value);
                if (discountType === 'percent' || discountType === 'percentage') {
                    discount = Math.round(subtotal * (discountValue / 100));
                } else {
                    discount = Math.round(discountValue);
                }
                discount = Math.min(subtotal, Math.max(0, discount));
            }

            if (hasTaxRateUpdate) {
                const taxableAmount = Math.max(0, subtotal - discount);
                taxAmount = await computeTaxAmount(connection, taxableAmount, req.body.tax_rate, req.user);
            } else if (hasDiscountUpdate) {
                const taxableAmount = Math.max(0, subtotal - discount);
                const [taxRows] = await connection.query(
                    'SELECT `key`, `value` FROM settings WHERE `key` IN (?, ?)',
                    ['tax_enabled', 'tax_percentage']
                );
                const taxMap = Object.fromEntries(taxRows.map((r) => [r.key, r.value]));
                const taxEnabled = taxMap.tax_enabled === 'true';
                if (taxEnabled) {
                    const taxPercent = taxMap.tax_percentage !== undefined ? parseFloat(taxMap.tax_percentage) : 11;
                    taxAmount = Number.isFinite(taxPercent) ? Math.round(taxableAmount * (taxPercent / 100)) : 0;
                } else {
                    const prevTaxable = Number(trx.subtotal || 0) - Number(trx.discount || 0);
                    if (Number(trx.tax_amount || 0) > 0 && prevTaxable > 0) {
                        taxAmount = Math.round(taxableAmount * (Number(trx.tax_amount) / prevTaxable));
                    } else {
                        taxAmount = 0;
                    }
                }
            }

            if (hasDiscountUpdate || hasTaxRateUpdate) {
                total = Math.max(0, subtotal - discount + taxAmount);
            }

            if (!req.body.status) {
                if (req.body.paid_amount !== undefined) {
                    if (trx.status !== 'pending' || paid > 0) {
                        status = paid >= total ? 'paid' : 'debt';
                    }
                } else if ((hasDiscountUpdate || hasTaxRateUpdate) && trx.status !== 'pending' && trx.status !== 'void' && trx.status !== 'batal') {
                    status = paid >= total ? 'paid' : 'debt';
                }
            }
            if (status === 'paid' && paid < total) {
                await connection.rollback();
                txStarted = false;
                return res.status(400).json({ message: 'Status lunas tidak valid karena jumlah bayar kurang dari total tagihan' });
            }
            if (status === 'void' || status === 'batal') {
                await restoreStockForTransaction(connection, trx, req.user.id, nowJakarta, 'Void Transaksi POS');
                await voidLinkedDpTasks(connection, trx, nowJakarta);
            }
        }

        const changeAmount = (status === 'pending' || status === 'void' || status === 'batal') ? 0 : Math.max(0, paid - total);

        await connection.query(
            `UPDATE transactions
             SET date = ?, customer_id = ?, customer_name = ?, customer_wa = ?,
                 payment_type = ?, notes = ?, status = ?,
                 subtotal = ?, discount = ?, tax_amount = ?, total = ?, paid = ?, change_amount = ?
             WHERE id = ?`,
            [
                nextDate,
                nextCustomerId,
                nextCustomerName,
                nextCustomerWa || null,
                nextPaymentMethod,
                nextNotes || null,
                status,
                subtotal,
                discount,
                taxAmount,
                total,
                paid,
                changeAmount,
                trx.id
            ]
        );

        const nextIsVoid = (status === 'void' || status === 'batal');
        const targetCashIn = (status === 'pending' || nextIsVoid) ? 0 : Math.min(paid, total);
        await reconcileCashFlowIn(
            connection,
            trx.id,
            targetCashIn,
            cfDate,
            `Penjualan ${trx.type || 'pos'} - ${trx.invoice_no || trx.id}`
        );

        const prevTrxCount = prevWasVoid ? 0 : 1;
        const nextTrxCount = nextIsVoid ? 0 : 1;
        if (prevCustomerId === nextCustomerId) {
            if (nextCustomerId) {
                const trxDelta = nextTrxCount - prevTrxCount;
                const spendDelta = targetCashIn - prevIncome;
                if (trxDelta !== 0 || spendDelta !== 0) {
                    await connection.query(
                        `UPDATE customers
                         SET total_trx = ${sqlGreatestZero('total_trx + ?', dialect)},
                             total_spend = ${sqlGreatestZero('total_spend + ?', dialect)}
                         WHERE id = ?`,
                        [trxDelta, spendDelta, nextCustomerId]
                    );
                }
            }
        } else {
            if (prevCustomerId && (prevTrxCount !== 0 || prevIncome !== 0)) {
                await connection.query(
                    `UPDATE customers
                     SET total_trx = ${sqlGreatestZero('total_trx - ?', dialect)},
                         total_spend = ${sqlGreatestZero('total_spend - ?', dialect)}
                     WHERE id = ?`,
                    [prevTrxCount, prevIncome, prevCustomerId]
                );
            }
            if (nextCustomerId && (nextTrxCount !== 0 || targetCashIn !== 0)) {
                await connection.query(
                    'UPDATE customers SET total_trx = total_trx + ?, total_spend = total_spend + ? WHERE id = ?',
                    [nextTrxCount, targetCashIn, nextCustomerId]
                );
            }
        }

        await connection.query(
            'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [req.user.id, req.user.name || 'Kasir', 'edit_transaction', 'Transaction', `Edit TRX ${trx.invoice_no || trx.id}`, req.ip || null]
        ).catch(() => {});

        await connection.commit();
        txStarted = false;

        for (const pid of touchedProductIds) {
            checkCriticalStock(req.db, pid).catch((err) => console.error('Stock check error:', err));
        }

        return res.json({
            message: 'Transaksi diupdate!',
            id: trx.id,
            subtotal,
            discount,
            tax_amount: taxAmount,
            total,
            paid,
            change_amount: changeAmount,
            status
        });
    } catch (error) {
        if (txStarted) {
            try { await connection.rollback(); } catch (_) {}
        }
        if (error instanceof HttpError) {
            return res.status(error.status).json({ error: error.message, message: error.message });
        }
        console.error('Edit transaction error:', error);
        return res.status(500).json({ message: 'Gagal update transaksi' });
    } finally {
        connection.release();
    }
});

// 6. Pelunasan
router.put('/:id/pay', verifyToken, requireRole(['admin', 'kasir']), validate(transactionPaySchema), async (req, res) => {
    const connection = await req.db.getConnection();
    let txStarted = false;
    try {
        await connection.beginTransaction();
        txStarted = true;
        const { id } = req.params;
        const { paidAmount, paymentMethod, customerWa, notes } = req.body;

        const [trxArr] = await connection.query('SELECT * FROM transactions WHERE id = ?', [id]);
        if (trxArr.length === 0) {
            await connection.rollback();
            txStarted = false;
            return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
        }
        const trx = trxArr[0];

        if (trx.status === 'paid') {
            await connection.rollback();
            txStarted = false;
            return res.status(409).json({ message: 'Transaksi sudah lunas' });
        }
        if (trx.status === 'void' || trx.status === 'batal') {
            await connection.rollback();
            txStarted = false;
            return res.status(409).json({ message: 'Transaksi sudah dibatalkan/void' });
        }

        const numericPaid = Number(paidAmount);
        const prevPaid = Number(trx.paid || 0);
        const trxTotal = Number(trx.total || 0);
        const newPaid = prevPaid + numericPaid;
        const newStatus = newPaid >= trxTotal ? 'paid' : 'debt';
        const changeAmount = Math.max(0, newPaid - trxTotal);

        const [cfRows] = await connection.query(
            "SELECT COALESCE(SUM(amount), 0) AS total_in FROM cash_flow WHERE reference_id = ? AND type = 'in'",
            [id]
        );
        const currentCashFlowSum = Number(cfRows[0]?.total_in || 0);
        const targetCashIn = Math.min(newPaid, trxTotal);
        const actualIncome = Math.max(0, targetCashIn - currentCashFlowSum);

        await connection.query(
            'UPDATE transactions SET paid = ?, change_amount = ?, payment_type = ?, status = ?, customer_wa = ?, notes = ? WHERE id = ?',
            [newPaid, changeAmount, paymentMethod, newStatus, customerWa ?? trx.customer_wa, notes ?? trx.notes, id]
        );

        if (actualIncome > 0) {
            const cashFlowId = 'cf-' + crypto.randomUUID();
            const todayDate = getJakartaDateString();
            await connection.query(
                `INSERT INTO cash_flow (id, date, type, category, amount, description, reference_id)
                 VALUES (?, ?, 'in', 'Penjualan', ?, ?, ?)`,
                [cashFlowId, todayDate, actualIncome, `Pelunasan ${trx.invoice_no || trx.id}`, id]
            );

            if (trx.customer_id) {
                await connection.query(
                    'UPDATE customers SET total_spend = total_spend + ? WHERE id = ?',
                    [actualIncome, trx.customer_id]
                );
            }
        }

        await connection.query(
            'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [req.user.id, req.user.name, 'payment', 'Transaction', `Pelunasan ${trx.invoice_no || trx.id}: ${numericPaid} via ${paymentMethod}`, req.ip || null]
        ).catch(() => {});

        await connection.commit();
        txStarted = false;
        return res.json({ message: 'Pembayaran berhasil dicatat', paid: newPaid, status: newStatus, change_amount: changeAmount });
    } catch (e) {
        if (txStarted) {
            try { await connection.rollback(); } catch (_) {}
        }
        return res.status(500).json({ message: 'Gagal mencatat pembayaran' });
    } finally {
        connection.release();
    }
});

// 7. Batal Pelunasan (Admin Only)
router.put('/:id/cancel-settlement', verifyToken, requireRole(['admin']), async (req, res) => {
    const connection = await req.db.getConnection();
    let txStarted = false;
    try {
        await connection.beginTransaction();
        txStarted = true;
        const { id } = req.params;

        const [trxArr] = await connection.query('SELECT * FROM transactions WHERE id = ?', [id]);
        if (trxArr.length === 0) {
            await connection.rollback();
            txStarted = false;
            return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
        }
        const trx = trxArr[0];

        await connection.query("UPDATE transactions SET status = 'debt' WHERE id = ?", [id]);

        await connection.query(
            'INSERT INTO activity_log (user_id, user_name, action, target, detail, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
            [req.user.id, req.user.name, 'cancel_payment', 'Transaction', `BATAL PELUNASAN (Admin) - Invoice ${trx.invoice_no || id}`, req.ip || null]
        ).catch(() => {});

        await connection.commit();
        txStarted = false;
        return res.json({ message: 'Status pelunasan berhasil dibatalkan!' });
    } catch (e) {
        if (txStarted) {
            try { await connection.rollback(); } catch (_) {}
        }
        return res.status(500).json({ message: 'Gagal membatalkan pelunasan' });
    } finally {
        connection.release();
    }
});

// 1c. GET Transaksi Berdasarkan ID (Unified Detail Handler)
router.get('/:id', verifyToken, async (req, res) => {
    try {
        const { id } = req.params;
        const [rows] = await req.db.query('SELECT * FROM transactions WHERE id = ? OR invoice_no = ?', [id, id]);
        if (rows.length === 0) {
            return res.status(404).json({ message: 'Transaksi tidak ditemukan' });
        }
        const trx = rows[0];
        const [details] = await req.db.query('SELECT * FROM transaction_details WHERE transaction_id = ?', [trx.id]);
        const mappedItems = details.map((d) => ({
            productId: d.product_id,
            name: d.name,
            qty: d.qty,
            price: d.price,
            subtotal: d.subtotal,
            discount: d.discount,
            note: d.note,
            source: d.product_id ? 'atk' : 'fc'
        }));
        return res.json(mapTransactionRow(trx, mappedItems));
    } catch (error) {
        return res.status(500).json({ message: 'Gagal mengambil detail transaksi' });
    }
});

module.exports = router;
