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

const attendanceRecordSchema = z.object({
    employee_id: z.string().trim().min(1, 'ID karyawan wajib diisi').max(60),
    date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
    clock_in: z.string().trim().max(50).optional().nullable(),
    clock_out: z.string().trim().max(50).optional().nullable(),
    work_hours: z.preprocess(
        toStrictOptionalNumber,
        z.number({ message: 'Jam kerja harus berupa angka' })
            .finite('Jam kerja harus berupa angka valid')
            .min(0, 'Jam kerja tidak boleh negatif')
            .max(24, 'Jam kerja maksimal 24 jam')
            .optional()
            .default(0)
    ),
    notes: z.string().trim().max(500).optional().nullable()
});

const attendanceBatchSchema = z.object({
    records: z.array(attendanceRecordSchema).min(1, 'Minimal 1 data absensi wajib dikirim')
});

const createLoanSchema = z.object({
    employee_id: z.string().trim().min(1, 'ID karyawan wajib diisi').max(60),
    amount: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Jumlah pinjaman harus berupa angka' })
            .finite('Jumlah pinjaman harus berupa angka valid')
            .positive('Jumlah pinjaman harus lebih dari 0')
    ),
    date: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD'),
    description: z.string().trim().max(500).optional().nullable()
});

const generateSalariesSchema = z.object({
    month: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Bulan harus berupa angka' })
            .finite()
            .int('Bulan harus bilangan bulat')
            .min(1, 'Bulan harus antara 1 sampai 12')
            .max(12, 'Bulan harus antara 1 sampai 12')
    ),
    year: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Tahun harus berupa angka' })
            .finite()
            .int('Tahun harus bilangan bulat')
            .min(2000, 'Tahun tidak valid')
            .max(2100, 'Tahun tidak valid')
    )
});

const paySalarySchema = z.object({
    loan_deduction: nonNegativeOptionalDefault0,
    attendance_bonus: nonNegativeOptionalDefault0,
    overtime_pay: nonNegativeOptionalDefault0,
    other_deductions: nonNegativeOptionalDefault0,
    notes: z.string().trim().max(500).optional().nullable()
});

const updateSalarySchema = z.object({
    base_processing_salary: nonNegativeOptional,
    attendance_bonus: nonNegativeOptional,
    overtime_pay: nonNegativeOptional,
    loan_deduction: nonNegativeOptional,
    other_deductions: nonNegativeOptional,
    status: z.literal('draft', {
        message: 'Status slip gaji hanya boleh draft; gunakan endpoint pembayaran untuk melunasi'
    }).optional()
}).refine((obj) => Object.keys(obj).length > 0, {
    message: 'Minimal satu field harus diperbarui'
});

module.exports = {
    attendanceBatchSchema,
    createLoanSchema,
    generateSalariesSchema,
    paySalarySchema,
    updateSalarySchema
};
