const { z } = require('zod');
const { STRICT_DATE_RE, STRICT_DATETIME_RE, getJakartaTimestamp } = require('../utils/timezone');

const toStrictNumber = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : NaN;
    if (typeof v === 'string') {
        const trimmed = v.trim();
        if (trimmed.length === 0) return NaN;
        const n = Number(trimmed);
        return Number.isFinite(n) ? n : NaN;
    }
    return NaN;
};

const requiredNumber = (minVal, exclusive, msg) => z.preprocess(
    (v) => toStrictNumber(v),
    exclusive
        ? z.number({ message: msg }).refine(Number.isFinite, msg).gt(minVal, msg)
        : z.number({ message: msg }).refine(Number.isFinite, msg).min(minVal, msg)
);

const purchaseItemSchema = z.object({
    type: z.enum(['product', 'material'], {
        message: 'Tipe item harus product atau material'
    }),
    id: z.string({ message: 'ID item wajib diisi' })
        .trim()
        .min(1, 'ID item wajib diisi'),
    name: z.string({ message: 'Nama item wajib diisi' })
        .trim()
        .min(1, 'Nama item wajib diisi'),
    qty: requiredNumber(0, true, 'Jumlah item harus lebih dari 0'),
    cost: requiredNumber(0, false, 'Harga modal harus berupa angka >= 0'),
    subtotal: requiredNumber(0, false, 'Subtotal harus berupa angka >= 0'),
    unit: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'pcs' : typeof v === 'string' ? v.trim() : v),
        z.string().max(30, 'Satuan maksimal 30 karakter')
    ).optional()
}).passthrough();

const purchaseSchema = z.object({
    supplier_id: z.preprocess(
        (v) => {
            if (v === '' || v === undefined || v === null) return null;
            if (typeof v !== 'string') return v;
            const trimmed = v.trim();
            return trimmed === '' || trimmed === 'null' || trimmed === 'undefined' ? null : trimmed;
        },
        z.string().min(1).max(100).nullable().optional()
    ),
    supplier_name: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'Umum' : typeof v === 'string' ? v.trim() : v),
        z.string().max(100, 'Nama supplier maksimal 100 karakter')
    ),
    date: z.preprocess(
        (v) => {
            if (v === '' || v === null || v === undefined) return undefined;
            return typeof v === 'string' ? v.trim() : v;
        },
        z.string({ message: 'Format tanggal pembelian tidak valid' })
            .refine(
                (v) => STRICT_DATETIME_RE.test(v) && getJakartaTimestamp(v) !== null,
                'Format tanggal pembelian tidak valid'
            )
            .transform((v) => (STRICT_DATE_RE.test(v) ? v : getJakartaTimestamp(v)))
            .optional()
    ),
    total_amount: requiredNumber(0, false, 'Total pembelian harus berupa angka >= 0'),
    payment_status: z.preprocess(
        (v) => (v === undefined || v === null || v === '' ? 'lunas' : typeof v === 'string' ? v.trim() : v),
        z.enum(['lunas', 'hutang'], {
            message: 'Status pembayaran harus lunas atau hutang'
        })
    ),
    notes: z.preprocess(
        (v) => {
            if (v === undefined || v === null) return null;
            if (typeof v !== 'string') return v;
            const trimmed = v.trim();
            return trimmed === '' ? null : trimmed;
        },
        z.string().max(500, 'Catatan maksimal 500 karakter').nullable().optional()
    ),
    items: z.array(purchaseItemSchema, { message: 'Daftar item pembelian wajib diisi' })
        .min(1, 'Minimal harus ada satu item')
});

module.exports = {
    purchaseItemSchema,
    purchaseSchema
};
