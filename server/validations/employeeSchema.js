const { z } = require('zod');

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

const nonNegativeOptional = z.preprocess(
    toStrictOptionalNumber,
    z.number({ message: 'Nominal harus berupa angka' })
        .finite('Nominal harus berupa angka valid')
        .min(0, 'Nominal tidak boleh negatif')
        .optional()
);

const createEmployeeSchema = z.object({
    user_id: z.string().trim().max(60).optional().nullable(),
    name: z.string().trim().min(1, 'Nama karyawan wajib diisi').max(100),
    nik: z.string().trim().max(50).optional().nullable(),
    phone: z.string().trim().max(30).optional().nullable(),
    address: z.string().trim().max(255).optional().nullable(),
    position: z.string().trim().max(100).optional().nullable(),
    salary_type: z.enum(['monthly', 'hourly'], {
        message: 'Tipe gaji tidak valid (monthly atau hourly)'
    }).optional().default('monthly'),
    base_salary: nonNegativeOptionalDefault0,
    hourly_rate: nonNegativeOptionalDefault0,
    isActive: z.boolean().optional(),
    is_active: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional()
});

const updateEmployeeSchema = z.object({
    user_id: z.string().trim().max(60).optional().nullable(),
    name: z.string().trim().min(1, 'Nama karyawan wajib diisi').max(100).optional(),
    nik: z.string().trim().max(50).optional().nullable(),
    phone: z.string().trim().max(30).optional().nullable(),
    address: z.string().trim().max(255).optional().nullable(),
    position: z.string().trim().max(100).optional().nullable(),
    salary_type: z.enum(['monthly', 'hourly'], {
        message: 'Tipe gaji tidak valid (monthly atau hourly)'
    }).optional(),
    base_salary: nonNegativeOptional,
    hourly_rate: nonNegativeOptional,
    isActive: z.boolean().optional(),
    is_active: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional()
}).refine((obj) => Object.keys(obj).length > 0, {
    message: 'Minimal satu field harus diperbarui'
});

module.exports = {
    createEmployeeSchema,
    updateEmployeeSchema
};
