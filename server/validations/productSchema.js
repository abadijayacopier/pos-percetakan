const { z } = require('zod');

const normalizeNullableId = (v) => {
    if (v === undefined || v === null) return null;
    if (typeof v !== 'string') return v;
    const trimmed = v.trim();
    if (trimmed === '' || trimmed === 'null' || trimmed === 'undefined') return null;
    return trimmed;
};

const optionalNullableString = (maxLen, msg) => z.preprocess(
    (v) => {
        if (v === undefined || v === null) return null;
        if (typeof v !== 'string') return v;
        const trimmed = v.trim();
        return trimmed === '' ? null : trimmed;
    },
    z.string().max(maxLen, msg).nullable().optional()
);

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

const optionalNumber = (minVal, defaultVal, msg) => z.preprocess(
    (v) => {
        if (v === undefined || v === null) return defaultVal;
        if (typeof v === 'string' && v.trim() === '') return defaultVal;
        return toStrictNumber(v);
    },
    z.number({ message: msg }).refine(Number.isFinite, msg).min(minVal, msg)
);

const optionalPositiveNumber = (msg) => z.preprocess(
    (v) => {
        if (v === undefined || v === null) return undefined;
        if (typeof v === 'string' && v.trim() === '') return undefined;
        return toStrictNumber(v);
    },
    z.number({ message: msg }).refine(Number.isFinite, msg).gt(0, msg).optional()
);

const requiredNumber = (minVal, exclusive, msg) => z.preprocess(
    (v) => toStrictNumber(v),
    exclusive
        ? z.number({ message: msg }).refine(Number.isFinite, msg).gt(minVal, msg)
        : z.number({ message: msg }).refine(Number.isFinite, msg).min(minVal, msg)
);

const categorySchema = z.object({
    name: z.string({ message: 'Nama kategori wajib diisi' })
        .trim()
        .min(1, 'Nama kategori wajib diisi')
        .max(100, 'Nama kategori maksimal 100 karakter'),
    type: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'barang' : typeof v === 'string' ? v.trim() : v),
        z.string().max(50, 'Tipe kategori maksimal 50 karakter')
    ),
    emoji: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? '📁' : typeof v === 'string' ? v.trim() : v),
        z.string().max(10, 'Emoji maksimal 10 karakter')
    )
});

const productSchema = z.object({
    code: z.string({ message: 'Kode produk wajib diisi' })
        .trim()
        .min(1, 'Kode produk wajib diisi')
        .max(50, 'Kode produk maksimal 50 karakter'),
    name: z.string({ message: 'Nama produk wajib diisi' })
        .trim()
        .min(1, 'Nama produk wajib diisi')
        .max(200, 'Nama produk maksimal 200 karakter'),
    categoryId: z.preprocess(normalizeNullableId, z.string().max(100).nullable().optional()),
    buyPrice: optionalNumber(0, 0, 'Harga beli harus berupa angka >= 0'),
    sellPrice: optionalNumber(0, 0, 'Harga jual harus berupa angka >= 0'),
    stock: optionalNumber(0, 0, 'Stok harus berupa angka >= 0'),
    minStock: optionalNumber(0, 0, 'Stok minimum harus berupa angka >= 0'),
    unit: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'pcs' : typeof v === 'string' ? v.trim() : v),
        z.string().min(1, 'Satuan wajib diisi').max(20, 'Satuan maksimal 20 karakter')
    ),
    type: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'barang' : typeof v === 'string' ? v.trim() : v),
        z.enum(['barang', 'jasa'], { message: 'Tipe produk harus barang atau jasa' })
    ),
    emoji: z.preprocess(
        (v) => (v === undefined || v === null ? undefined : typeof v === 'string' ? (v.trim() === '' ? undefined : v.trim()) : v),
        z.string().max(10, 'Emoji maksimal 10 karakter').optional()
    ),
    materialId: z.preprocess(normalizeNullableId, z.string().max(100).nullable().optional()),
    material_id: z.preprocess(normalizeNullableId, z.string().max(100).nullable().optional()),
    materialQty: optionalPositiveNumber('Jumlah bahan harus > 0'),
    material_qty: optionalPositiveNumber('Jumlah bahan harus > 0')
});

const opnameSchema = z.object({
    actualStock: requiredNumber(0, false, 'Stok aktual harus berupa angka >= 0'),
    notes: optionalNullableString(500, 'Catatan maksimal 500 karakter')
});

const stockOpnameBodySchema = opnameSchema.extend({
    productId: z.string({ message: 'ID produk wajib diisi' })
        .trim()
        .min(1, 'ID produk wajib diisi')
});

const reportDamagedSchema = z.object({
    productId: z.string({ message: 'ID barang wajib diisi' })
        .trim()
        .min(1, 'ID barang wajib diisi'),
    qty: requiredNumber(0, true, 'Jumlah barang rusak harus lebih dari 0'),
    notes: optionalNullableString(500, 'Catatan maksimal 500 karakter')
});

const importProductsSchema = z.object({
    items: z.array(z.object({
        code: z.preprocess(
            (v) => {
                if (v === undefined || v === null) return '';
                if (typeof v === 'string') return v.trim();
                if (typeof v === 'number' && Number.isFinite(v)) return String(v);
                return v;
            },
            z.string({ message: 'Kode produk harus berupa teks atau angka' }).max(50, 'Kode produk maksimal 50 karakter')
        ),
        name: z.string({ message: 'Nama produk wajib diisi' })
            .trim()
            .min(1, 'Nama produk wajib diisi')
            .max(200, 'Nama produk maksimal 200 karakter'),
        category: optionalNullableString(100, 'Kategori maksimal 100 karakter'),
        buyPrice: optionalNumber(0, 0, 'Harga beli harus berupa angka >= 0'),
        sellPrice: optionalNumber(0, 0, 'Harga jual harus berupa angka >= 0'),
        stock: optionalNumber(0, 0, 'Stok harus berupa angka >= 0'),
        minStock: optionalNumber(0, 0, 'Stok minimum harus berupa angka >= 0'),
        unit: z.preprocess(
            (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? 'pcs' : typeof v === 'string' ? v.trim() : v),
            z.string().max(20, 'Satuan maksimal 20 karakter')
        )
    })).min(1, 'Minimal satu item produk diperlukan')
});

module.exports = {
    categorySchema,
    productSchema,
    opnameSchema,
    stockOpnameBodySchema,
    reportDamagedSchema,
    importProductsSchema
};
