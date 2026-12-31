const { z } = require('zod');

const ALLOWED_SERVICE_STATUSES = [
    'diterima',
    'pending',
    'approval',
    'pengerjaan',
    'proses',
    'selesai',
    'Selesai',
    'diambil',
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
    z.number({ message: 'Nilai harus berupa angka' })
        .finite('Nilai harus berupa angka valid')
        .min(0, 'Nilai tidak boleh negatif')
        .optional()
        .default(0)
);

const nonNegativeOptional = z.preprocess(
    toStrictOptionalNumber,
    z.number({ message: 'Nilai harus berupa angka' })
        .finite('Nilai harus berupa angka valid')
        .min(0, 'Nilai tidak boleh negatif')
        .optional()
);

const sparepartItemSchema = z.preprocess((val) => {
    if (!val || typeof val !== 'object') return val;
    return {
        ...val,
        productId: val.productId ?? val.product_id ?? null
    };
}, z.object({
    productId: z.string().trim().max(60).optional().nullable(),
    name: z.string().trim().min(1, 'Nama sparepart wajib diisi').max(200),
    qty: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Qty sparepart harus berupa angka' })
            .finite('Qty sparepart harus berupa angka valid')
            .int('Qty sparepart harus bilangan bulat')
            .positive('Qty sparepart harus lebih dari 0')
    ),
    price: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Harga sparepart harus berupa angka' })
            .finite('Harga sparepart harus berupa angka valid')
            .min(0, 'Harga sparepart tidak boleh negatif')
    )
}));

const createServiceSchema = z.preprocess((val) => {
    if (!val || typeof val !== 'object') return val;
    return {
        ...val,
        conditionPhysic: val.conditionPhysic ?? val.condition
    };
}, z.object({
    serviceNo: z.string().trim().max(60).optional().nullable(),
    customerId: z.string().trim().max(60).optional().nullable(),
    customerName: z.string().trim().min(1, 'Nama pelanggan wajib diisi').max(100),
    phone: z.string().trim().max(30).optional().nullable().transform((v) => v ?? ''),
    machineInfo: z.string().trim().min(1, 'Informasi mesin wajib diisi').max(150),
    serialNo: z.string().trim().max(100).optional().nullable(),
    complaint: z.string().trim().min(1, 'Keluhan wajib diisi').max(1000),
    conditionPhysic: z.string().trim().max(500).optional().nullable(),
    diagnosis: z.string().trim().max(1000).optional().nullable(),
    status: z.enum(ALLOWED_SERVICE_STATUSES, {
        message: 'Status service tidak valid'
    }).optional().default('diterima'),
    technicianId: z.string().trim().max(60).optional().nullable(),
    warrantyEnd: z.string().trim().max(50).optional().nullable(),
    dpAmount: nonNegativeOptionalDefault0,
    laborCost: nonNegativeOptionalDefault0,
    spareparts: z.array(sparepartItemSchema).optional().default([])
}));

const updateServiceSchema = z.preprocess((val) => {
    if (!val || typeof val !== 'object') return val;
    const next = { ...val };
    if (next.condition !== undefined && next.conditionPhysic === undefined) {
        next.conditionPhysic = next.condition;
    }
    return next;
}, z.object({
    serviceNo: z.string().trim().min(1).max(60).optional(),
    customerId: z.string().trim().max(60).optional().nullable(),
    customerName: z.string().trim().min(1, 'Nama pelanggan tidak boleh kosong').max(100).optional(),
    phone: z.string().trim().max(30).optional().nullable(),
    machineInfo: z.string().trim().min(1, 'Informasi mesin tidak boleh kosong').max(150).optional(),
    serialNo: z.string().trim().max(100).optional().nullable(),
    complaint: z.string().trim().min(1, 'Keluhan tidak boleh kosong').max(1000).optional(),
    conditionPhysic: z.string().trim().max(500).optional().nullable(),
    diagnosis: z.string().trim().max(1000).optional().nullable(),
    status: z.enum(ALLOWED_SERVICE_STATUSES, {
        message: 'Status service tidak valid'
    }).optional(),
    technicianId: z.string().trim().max(60).optional().nullable(),
    warrantyEnd: z.string().trim().max(50).optional().nullable(),
    dpAmount: nonNegativeOptional,
    laborCost: nonNegativeOptional,
    spareparts: z.array(sparepartItemSchema).optional()
}).refine((obj) => Object.keys(obj).length > 0, {
    message: 'Minimal satu field harus diperbarui'
}));

const updateServiceStatusSchema = z.object({
    status: z.enum(ALLOWED_SERVICE_STATUSES, {
        message: 'Status service tidak valid'
    })
});

const payServiceSchema = z.object({
    serviceNo: z.string().trim().min(1).max(60).optional(),
    totalCost: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Total pembayaran harus berupa angka' })
            .finite('Total pembayaran harus berupa angka valid')
            .positive('Total pembayaran harus lebih dari 0')
    )
});

const publicServiceSchema = z.preprocess((val) => {
    if (!val || typeof val !== 'object') return val;
    return {
        ...val,
        machineInfo: val.machineInfo ?? val.model,
        conditionPhysic: val.conditionPhysic ?? val.condition ?? val.address
    };
}, z.object({
    shopId: z.union([z.string().trim(), z.number().transform(String)]).optional().nullable(),
    customerName: z.string().trim().min(1, 'Nama pelanggan wajib diisi').max(100),
    phone: z.string().trim().min(5, 'Nomor telepon minimal 5 karakter').max(30),
    machineInfo: z.string().trim().min(1, 'Tipe/model mesin wajib diisi').max(150),
    serialNo: z.string().trim().max(100).optional().nullable(),
    address: z.string().trim().max(255).optional().nullable(),
    complaint: z.string().trim().min(1, 'Keluhan wajib diisi').max(1000),
    conditionPhysic: z.string().trim().max(500).optional().nullable()
}));

module.exports = {
    ALLOWED_SERVICE_STATUSES,
    sparepartItemSchema,
    createServiceSchema,
    updateServiceSchema,
    updateServiceStatusSchema,
    payServiceSchema,
    publicServiceSchema
};
