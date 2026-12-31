const { z } = require('zod');

const ALLOWED_SPK_STATUSES = [
    'Menunggu Antrian',
    'Dalam Proses Cetak',
    'Proses Cetak',
    'Finishing',
    'Quality Control',
    'QC',
    'Selesai',
    'Siap Diambil',
    'Diambil',
    'Batal',
    'selesai',
    'batal'
];

const toStrictNumber = (v) => {
    if (typeof v === 'number') return v;
    if (typeof v === 'string') {
        const trimmed = v.trim();
        if (trimmed.length === 0) return NaN;
        const n = Number(trimmed);
        return Number.isFinite(n) ? n : NaN;
    }
    return NaN;
};

const toStrictOptionalNumber = (v) => {
    if (v === '' || v === null || v === undefined) return undefined;
    return toStrictNumber(v);
};

const nonNegativeOptionalDefault0 = z.preprocess(
    toStrictOptionalNumber,
    z.number({ message: 'Nominal harus berupa angka' })
        .finite('Nominal harus berupa angka valid')
        .min(0, 'Nominal tidak boleh negatif')
        .optional()
        .default(0)
);

const createSpkSchema = z.object({
    customer_id: z.string().trim().max(60).optional().nullable(),
    customer_name: z.string().trim().min(1, 'Nama pelanggan wajib diisi').max(150),
    customer_phone: z.string().trim().max(30).optional().nullable(),
    customer_company: z.string().trim().max(150).optional().nullable(),
    product_name: z.string().trim().min(1, 'Nama produk wajib diisi').max(200),
    product_qty: z.preprocess(
        toStrictOptionalNumber,
        z.number({ message: 'Jumlah produk harus berupa angka' })
            .finite('Jumlah produk harus berupa angka valid')
            .positive('Jumlah wajib positif')
            .optional()
            .default(1)
    ),
    product_unit: z.string().trim().min(1).max(30).optional().default('pcs'),
    kategori: z.string().trim().min(1).max(60).optional().default('Cetak Offset'),
    specs_material: z.string().trim().max(500).optional().nullable(),
    specs_finishing: z.string().trim().max(500).optional().nullable(),
    specs_notes: z.string().trim().max(1000).optional().nullable(),
    biaya_cetak: nonNegativeOptionalDefault0,
    biaya_material: nonNegativeOptionalDefault0,
    biaya_finishing: nonNegativeOptionalDefault0,
    biaya_desain: nonNegativeOptionalDefault0,
    biaya_lainnya: nonNegativeOptionalDefault0,
    dp_amount: nonNegativeOptionalDefault0,
    priority: z.enum(['Rendah', 'Normal', 'Tinggi', 'Urgent'], {
        message: 'Prioritas SPK tidak valid'
    }).optional().default('Normal'),
    assigned_to: z.string().trim().max(60).optional().nullable(),
    deadline: z.string().trim().max(50).optional().nullable()
});

const updateSpkStatusSchema = z.object({
    status: z.enum(ALLOWED_SPK_STATUSES, {
        message: 'Status SPK tidak valid'
    })
});

const finalizeSpkSchema = z.object({
    biaya_cetak: nonNegativeOptionalDefault0,
    biaya_material: nonNegativeOptionalDefault0,
    biaya_finishing: nonNegativeOptionalDefault0,
    biaya_desain: nonNegativeOptionalDefault0,
    biaya_lainnya: nonNegativeOptionalDefault0
});

const paySpkSchema = z.object({
    amount: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Nominal pembayaran harus berupa angka' })
            .finite('Nominal pembayaran harus berupa angka valid')
            .positive('Nominal pembayaran harus lebih dari 0')
    ),
    method: z.string().trim().min(1, 'Metode pembayaran wajib diisi').max(50).optional().default('Tunai'),
    payment_type: z.enum(['DP', 'Pelunasan', 'Cicilan'], {
        message: 'Tipe pembayaran tidak valid'
    }).optional().default('Pelunasan'),
    bank_ref: z.string().trim().max(100).optional().nullable()
});

const handoverSpkSchema = z.object({
    received_by_name: z.string().trim().min(1, 'Nama penerima wajib diisi').max(150),
    received_by_phone: z.string().trim().max(30).optional().nullable(),
    signature_data: z.string().optional().nullable(),
    photo_evidence: z.string().optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable()
});

module.exports = {
    ALLOWED_SPK_STATUSES,
    createSpkSchema,
    updateSpkStatusSchema,
    finalizeSpkSchema,
    paySpkSchema,
    handoverSpkSchema
};
