const { z } = require('zod');

const optionalNullableString = (maxLen, msg) => z.preprocess(
    (v) => {
        if (v === undefined || v === null) return null;
        if (typeof v !== 'string') return v;
        const trimmed = v.trim();
        return trimmed === '' || trimmed === 'null' || trimmed === 'undefined' ? null : trimmed;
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

const optionalNonNegNumber = (defaultVal, msg) => z.preprocess(
    (v) => {
        if (v === undefined || v === null) return defaultVal;
        if (typeof v === 'string' && v.trim() === '') return defaultVal;
        return toStrictNumber(v);
    },
    z.number({ message: msg }).refine(Number.isFinite, msg).min(0, msg)
);

const optionalUnsetNonNegNumber = (msg) => z.preprocess(
    (v) => {
        if (v === undefined || v === null) return undefined;
        if (typeof v === 'string' && v.trim() === '') return undefined;
        return toStrictNumber(v);
    },
    z.number({ message: msg }).refine(Number.isFinite, msg).min(0, msg).optional()
);

const normalizeActive = (v) => {
    if (v === undefined || v === null || v === '') return undefined;
    if (v === true || v === 1 || v === '1' || v === 'true') return 1;
    if (v === false || v === 0 || v === '0' || v === 'false') return 0;
    return v;
};

const materialCreateSchema = z.object({
    nama_bahan: z.string({ message: 'Nama bahan wajib diisi' })
        .trim()
        .min(1, 'Nama bahan wajib diisi')
        .max(200, 'Nama bahan maksimal 200 karakter'),
    kategori: z.string({ message: 'Kategori bahan wajib diisi' })
        .trim()
        .min(1, 'Kategori bahan wajib diisi')
        .max(100, 'Kategori bahan maksimal 100 karakter'),
    satuan: z.string({ message: 'Satuan bahan wajib diisi' })
        .trim()
        .min(1, 'Satuan bahan wajib diisi')
        .max(20, 'Satuan bahan maksimal 20 karakter'),
    harga_modal: optionalNonNegNumber(0, 'Harga modal harus berupa angka >= 0'),
    harga_jual: optionalNonNegNumber(0, 'Harga jual harus berupa angka >= 0'),
    stok_saat_ini: optionalNonNegNumber(0, 'Stok saat ini harus berupa angka >= 0'),
    stok_minimum: optionalNonNegNumber(0, 'Stok minimum harus berupa angka >= 0'),
    barcode: optionalNullableString(50, 'Barcode maksimal 50 karakter'),
    lokasi_rak: optionalNullableString(100, 'Lokasi rak maksimal 100 karakter'),
    supplier_id: optionalNullableString(50, 'ID supplier maksimal 50 karakter'),
    is_active: z.preprocess(
        (v) => (v === undefined || v === null || v === '' ? 1 : normalizeActive(v)),
        z.union([z.literal(0), z.literal(1)], { message: 'Status aktif tidak valid' })
    )
});

const materialUpdateSchema = z.object({
    nama_bahan: z.string({ message: 'Nama bahan wajib diisi' })
        .trim()
        .min(1, 'Nama bahan wajib diisi')
        .max(200, 'Nama bahan maksimal 200 karakter'),
    kategori: z.string({ message: 'Kategori bahan wajib diisi' })
        .trim()
        .min(1, 'Kategori bahan wajib diisi')
        .max(100, 'Kategori bahan maksimal 100 karakter'),
    satuan: z.string({ message: 'Satuan bahan wajib diisi' })
        .trim()
        .min(1, 'Satuan bahan wajib diisi')
        .max(20, 'Satuan bahan maksimal 20 karakter'),
    harga_modal: optionalNonNegNumber(0, 'Harga modal harus berupa angka >= 0'),
    harga_jual: optionalNonNegNumber(0, 'Harga jual harus berupa angka >= 0'),
    stok_saat_ini: optionalUnsetNonNegNumber('Stok saat ini harus berupa angka >= 0'),
    stok_minimum: optionalNonNegNumber(0, 'Stok minimum harus berupa angka >= 0'),
    barcode: optionalNullableString(50, 'Barcode maksimal 50 karakter'),
    lokasi_rak: optionalNullableString(100, 'Lokasi rak maksimal 100 karakter'),
    supplier_id: optionalNullableString(50, 'ID supplier maksimal 50 karakter'),
    is_active: z.preprocess(
        normalizeActive,
        z.union([z.literal(0), z.literal(1)], { message: 'Status aktif tidak valid' }).optional()
    )
});

const materialStockSchema = z.object({
    tipe: z.enum(['masuk', 'keluar', 'penyesuaian'], {
        message: 'Tipe mutasi harus masuk, keluar, atau penyesuaian'
    }),
    jumlah: z.preprocess(
        (v) => toStrictNumber(v),
        z.number({ message: 'Jumlah mutasi wajib berupa angka' }).refine(Number.isFinite, 'Jumlah mutasi wajib berupa angka')
    ),
    catatan: optionalNullableString(500, 'Catatan maksimal 500 karakter')
}).superRefine((val, ctx) => {
    if ((val.tipe === 'masuk' || val.tipe === 'keluar') && val.jumlah <= 0) {
        ctx.addIssue({
            code: 'custom',
            path: ['jumlah'],
            message: 'Jumlah mutasi masuk/keluar harus lebih dari 0'
        });
    }
    if (val.tipe === 'penyesuaian' && val.jumlah < 0) {
        ctx.addIssue({
            code: 'custom',
            path: ['jumlah'],
            message: 'Jumlah penyesuaian stok tidak boleh negatif'
        });
    }
});

module.exports = {
    materialCreateSchema,
    materialUpdateSchema,
    materialStockSchema
};
