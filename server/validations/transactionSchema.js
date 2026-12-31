'use strict';

const { z } = require('zod');
const { STRICT_DATETIME_RE, getJakartaTimestamp } = require('../utils/timezone');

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

const toStrictOptionalNumber = (v) => {
    if (v === undefined || v === null) return undefined;
    if (typeof v === 'string' && v.trim() === '') return undefined;
    return toStrictNumber(v);
};

const toStrictOptionalDefaultNumber = (defaultVal) => (v) => {
    if (v === undefined || v === null) return defaultVal;
    if (typeof v === 'string' && v.trim() === '') return defaultVal;
    return toStrictNumber(v);
};

const normalizeOptionalId = (v) => {
    if (v === undefined || v === null) return null;
    if (typeof v === 'number' && Number.isFinite(v)) return String(v);
    if (typeof v !== 'string') return v;
    const trimmed = v.trim();
    if (trimmed === '' || trimmed === 'null' || trimmed === 'undefined') return null;
    return trimmed;
};

const normalizeOptionalString = (v) => {
    if (v === undefined || v === null) return null;
    if (typeof v !== 'string') return v;
    const trimmed = v.trim();
    return trimmed === '' ? null : trimmed;
};

const normalizeStatus = (v) => {
    if (v === undefined || v === null || v === '') return undefined;
    if (typeof v !== 'string') return v;
    const trimmed = v.trim();
    if (trimmed === 'Lunas') return 'paid';
    if (trimmed === 'Cicil' || trimmed === 'unpaid') return 'debt';
    return trimmed;
};

const transactionItemSchema = z.preprocess((val) => {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return val;
    const rawCandidate = val.product_id ?? val.productId ?? val.id ?? null;
    return {
        raw_id: normalizeOptionalId(rawCandidate),
        product_id: normalizeOptionalId(val.product_id ?? val.productId ?? val.id ?? null),
        fotocopy_id: normalizeOptionalId(val.fotocopy_id ?? val.fotocopyId ?? null),
        material_id: normalizeOptionalId(val.material_id ?? val.materialId ?? null),
        material_qty: val.material_qty ?? val.materialQty,
        name: val.name,
        type: val.type,
        source: val.source,
        qty: val.qty,
        unit_price: val.unit_price ?? val.unitPrice ?? val.price,
        width: val.width ?? val.meta?.width,
        height: val.height ?? val.meta?.height,
        design_cost: val.design_cost ?? val.designCost,
        discount: val.discount,
        price_override: val.price_override ?? val.manual_price_override ?? val.priceOverride,
        note: val.note,
        side: val.side,
        inputMode: val.inputMode ?? val.input_mode,
        meta: val.meta
    };
}, z.object({
    raw_id: z.string().max(100).nullable().optional(),
    product_id: z.string().max(100).nullable().optional(),
    fotocopy_id: z.string().max(100).nullable().optional(),
    material_id: z.string().max(100).nullable().optional(),
    material_qty: z.preprocess(
        toStrictOptionalDefaultNumber(1),
        z.number({ message: 'Jumlah bahan item harus berupa angka > 0' })
            .finite('Jumlah bahan item harus valid')
            .positive('Jumlah bahan item harus lebih dari 0')
    ),
    name: z.string({ message: 'Nama item wajib diisi' })
        .trim()
        .min(1, 'Nama item wajib diisi')
        .max(200, 'Nama item maksimal 200 karakter'),
    type: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'barang' : typeof v === 'string' ? v.trim() : v),
        z.string().max(50, 'Tipe item maksimal 50 karakter')
    ),
    source: z.preprocess(normalizeOptionalString, z.string().max(30).nullable().optional()),
    qty: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Qty item wajib berupa angka' })
            .finite('Qty item harus valid')
            .positive('Qty item harus lebih dari 0')
    ),
    unit_price: z.preprocess(
        toStrictOptionalNumber,
        z.number({ message: 'Harga satuan harus berupa angka >= 0' })
            .finite('Harga satuan harus valid')
            .min(0, 'Harga satuan tidak boleh negatif')
            .optional()
    ),
    width: z.preprocess(
        toStrictOptionalNumber,
        z.number({ message: 'Lebar harus berupa angka >= 0' })
            .finite('Lebar harus valid')
            .min(0, 'Lebar tidak boleh negatif')
            .optional()
    ),
    height: z.preprocess(
        toStrictOptionalNumber,
        z.number({ message: 'Tinggi harus berupa angka >= 0' })
            .finite('Tinggi harus valid')
            .min(0, 'Tinggi tidak boleh negatif')
            .optional()
    ),
    design_cost: z.preprocess(
        toStrictOptionalDefaultNumber(0),
        z.number({ message: 'Biaya desain harus berupa angka >= 0' })
            .finite('Biaya desain harus valid')
            .min(0, 'Biaya desain tidak boleh negatif')
    ),
    discount: z.preprocess(
        toStrictOptionalDefaultNumber(0),
        z.number({ message: 'Diskon item harus berupa angka >= 0' })
            .finite('Diskon item harus valid')
            .min(0, 'Diskon item tidak boleh negatif')
    ),
    price_override: z.boolean({ message: 'price_override harus berupa boolean' }).optional().default(false),
    note: z.preprocess(normalizeOptionalString, z.string().max(500).nullable().optional()),
    side: z.preprocess(
        (v) => (v === undefined || v === null || v === '' ? undefined : String(v)),
        z.string().max(10).optional()
    ),
    inputMode: z.preprocess(normalizeOptionalString, z.string().max(30).nullable().optional()),
    meta: z.record(z.string(), z.any()).nullable().optional()
}));

const mapTransactionAliases = (val) => {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return val;
    return {
        invoice_no: val.invoice_no ?? val.invoiceNo,
        date: val.date,
        customer_id: val.customer_id ?? val.customerId,
        customer_name: val.customer_name ?? val.customerName,
        customer_wa: val.customer_wa ?? val.customerWa ?? val.customerPhone,
        type: val.type,
        discount_type: val.discount_type ?? val.discountType,
        discount_value: val.discount_value ?? val.discountValue ?? val.discount,
        tax_rate: val.tax_rate ?? val.taxRate,
        payment_method: val.payment_method ?? val.paymentType ?? val.paymentMethod,
        paid_amount: val.paid_amount ?? val.paid ?? val.paidAmount,
        status: val.status,
        dp_task_id: val.dp_task_id ?? val.dpTaskId,
        spk_id: val.spk_id ?? val.spkId,
        shift_id: val.shift_id ?? val.shiftId,
        notes: val.notes,
        price_override: val.price_override ?? val.manual_price_override ?? val.priceOverride,
        items: val.items
    };
};

const dateFieldSchema = z.preprocess(
    (v) => {
        if (v === undefined || v === null || v === '') return undefined;
        return typeof v === 'string' ? v.trim() : v;
    },
    z.string({ message: 'Format tanggal transaksi tidak valid' })
        .refine(
            (v) => STRICT_DATETIME_RE.test(v) && getJakartaTimestamp(v) !== null,
            'Format tanggal transaksi tidak valid'
        )
        .optional()
);

const discountTypeSchema = z.preprocess(
    (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'fixed' : typeof v === 'string' ? v.trim().toLowerCase() : v),
    z.enum(['fixed', 'nominal', 'percent', 'percentage'], {
        message: 'Tipe diskon harus fixed, nominal, percent, atau percentage'
    })
);

const createTransactionSchema = z.preprocess(mapTransactionAliases, z.object({
    invoice_no: z.preprocess(normalizeOptionalString, z.string().max(50).nullable().optional()),
    date: dateFieldSchema,
    customer_id: z.preprocess(normalizeOptionalId, z.string().max(100).nullable().optional()),
    customer_name: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'Umum' : typeof v === 'string' ? v.trim() : v),
        z.string({ message: 'Nama pelanggan tidak valid' }).max(100, 'Nama pelanggan maksimal 100 karakter')
    ),
    customer_wa: z.preprocess(normalizeOptionalString, z.string().max(30).nullable().optional()),
    type: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'pos' : typeof v === 'string' ? v.trim() : v),
        z.string().max(50, 'Tipe transaksi maksimal 50 karakter')
    ),
    discount_type: discountTypeSchema,
    discount_value: z.preprocess(
        toStrictOptionalDefaultNumber(0),
        z.number({ message: 'Nilai diskon harus berupa angka >= 0' })
            .finite('Nilai diskon harus valid')
            .min(0, 'Nilai diskon tidak boleh negatif')
    ),
    tax_rate: z.preprocess(
        toStrictOptionalNumber,
        z.number({ message: 'Persentase PPN harus berupa angka 0-100' })
            .finite('Persentase PPN harus valid')
            .min(0, 'Persentase PPN tidak boleh negatif')
            .max(100, 'Persentase PPN maksimal 100%')
            .optional()
    ),
    payment_method: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'tunai' : typeof v === 'string' ? v.trim() : v),
        z.string().max(50, 'Metode pembayaran maksimal 50 karakter')
    ),
    paid_amount: z.preprocess(
        toStrictOptionalDefaultNumber(0),
        z.number({ message: 'Nominal bayar harus berupa angka >= 0' })
            .finite('Nominal bayar harus valid')
            .min(0, 'Nominal bayar tidak boleh negatif')
    ),
    status: z.preprocess(
        normalizeStatus,
        z.enum(['paid', 'debt', 'pending', 'void'], {
            message: 'Status transaksi tidak valid (paid, debt, pending, void)'
        }).optional()
    ),
    dp_task_id: z.preprocess(normalizeOptionalId, z.string().max(100).nullable().optional()),
    spk_id: z.preprocess(normalizeOptionalId, z.string().max(100).nullable().optional()),
    shift_id: z.preprocess(normalizeOptionalId, z.string().max(100).nullable().optional()),
    notes: z.preprocess(normalizeOptionalString, z.string().max(1000).nullable().optional()),
    price_override: z.boolean({ message: 'price_override harus berupa boolean' }).optional().default(false),
    items: z.array(transactionItemSchema, { message: 'Daftar item transaksi wajib berupa array' })
        .min(1, 'Minimal 1 item transaksi wajib diisi')
}).superRefine((val, ctx) => {
    if ((val.discount_type === 'percent' || val.discount_type === 'percentage') && val.discount_value > 100) {
        ctx.addIssue({
            code: 'custom',
            path: ['discount_value'],
            message: 'Diskon persentase tidak boleh melebihi 100%'
        });
    }
}));

const updateTransactionSchema = z.preprocess(mapTransactionAliases, z.object({
    date: dateFieldSchema,
    customer_id: z.preprocess(
        (v) => (v === undefined ? undefined : normalizeOptionalId(v)),
        z.string().max(100).nullable().optional()
    ),
    customer_name: z.preprocess(
        (v) => (v === undefined ? undefined : typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
        z.string().max(100, 'Nama pelanggan maksimal 100 karakter').optional()
    ),
    customer_wa: z.preprocess(
        (v) => (v === undefined ? undefined : normalizeOptionalString(v)),
        z.string().max(30).nullable().optional()
    ),
    discount_type: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? undefined : typeof v === 'string' ? v.trim().toLowerCase() : v),
        z.enum(['fixed', 'nominal', 'percent', 'percentage'], {
            message: 'Tipe diskon harus fixed, nominal, percent, atau percentage'
        }).optional()
    ),
    discount_value: z.preprocess(
        toStrictOptionalNumber,
        z.number({ message: 'Nilai diskon harus berupa angka >= 0' })
            .finite('Nilai diskon harus valid')
            .min(0, 'Nilai diskon tidak boleh negatif')
            .optional()
    ),
    tax_rate: z.preprocess(
        toStrictOptionalNumber,
        z.number({ message: 'Persentase PPN harus berupa angka 0-100' })
            .finite('Persentase PPN harus valid')
            .min(0, 'Persentase PPN tidak boleh negatif')
            .max(100, 'Persentase PPN maksimal 100%')
            .optional()
    ),
    payment_method: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? undefined : typeof v === 'string' ? v.trim() : v),
        z.string().max(50, 'Metode pembayaran maksimal 50 karakter').optional()
    ),
    paid_amount: z.preprocess(
        toStrictOptionalNumber,
        z.number({ message: 'Nominal bayar harus berupa angka >= 0' })
            .finite('Nominal bayar harus valid')
            .min(0, 'Nominal bayar tidak boleh negatif')
            .optional()
    ),
    status: z.preprocess(
        normalizeStatus,
        z.enum(['paid', 'debt', 'pending', 'void'], {
            message: 'Status transaksi tidak valid'
        }).optional()
    ),
    notes: z.preprocess(
        (v) => (v === undefined ? undefined : normalizeOptionalString(v)),
        z.string().max(1000).nullable().optional()
    ),
    price_override: z.boolean({ message: 'price_override harus berupa boolean' }).optional().default(false),
    items: z.array(transactionItemSchema, { message: 'Daftar item transaksi wajib berupa array' })
        .min(1, 'Minimal 1 item jika mengubah daftar item')
        .optional()
}).superRefine((val, ctx) => {
    if (
        val.discount_value !== undefined &&
        (val.discount_type === 'percent' || val.discount_type === 'percentage') &&
        val.discount_value > 100
    ) {
        ctx.addIssue({
            code: 'custom',
            path: ['discount_value'],
            message: 'Diskon persentase tidak boleh melebihi 100%'
        });
    }
}));

const fotocopyPriceUpdateSchema = z.object({
    price: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Harga fotocopy harus berupa angka >= 0' })
            .finite('Harga fotocopy harus valid')
            .min(0, 'Harga fotocopy tidak boleh negatif')
    ),
    paper: z.string().trim().min(1).max(50).optional().nullable(),
    color: z.string().trim().min(1).max(30).optional().nullable(),
    side: z.preprocess(
        (v) => (v === undefined || v === null ? v : String(v).trim()),
        z.string().min(1).max(10).optional().nullable()
    )
});

const fotocopyPriceBulkSchema = z.array(z.object({
    id: z.string().trim().max(50).optional().nullable(),
    paper: z.string({ message: 'Ukuran kertas wajib diisi' }).trim().min(1).max(50),
    color: z.string({ message: 'Tipe warna wajib diisi' }).trim().min(1).max(30),
    side: z.preprocess(
        (v) => (v === undefined || v === null ? '' : String(v).trim()),
        z.string().min(1, 'Sisi cetak wajib diisi').max(10)
    ),
    price: z.preprocess(
        toStrictOptionalDefaultNumber(0),
        z.number({ message: 'Harga harus berupa angka >= 0' }).finite().min(0)
    )
})).min(1, 'Data harga tidak boleh kosong');

module.exports = {
    transactionItemSchema,
    createTransactionSchema,
    updateTransactionSchema,
    fotocopyPriceUpdateSchema,
    fotocopyPriceBulkSchema
};
