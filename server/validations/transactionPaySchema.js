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

const transactionPaySchema = z.preprocess((val) => {
    if (!val || typeof val !== 'object') return val;
    return {
        ...val,
        paidAmount: val.paidAmount ?? val.paid_amount,
        paymentMethod: val.paymentMethod ?? val.payment_method
    };
}, z.object({
    paidAmount: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Nominal pembayaran harus berupa angka' })
            .finite('Nominal pembayaran harus berupa angka valid')
            .positive('Nominal pembayaran harus lebih dari 0')
    ),
    paymentMethod: z.string()
        .trim()
        .min(1, 'Metode pembayaran wajib diisi')
        .max(50)
        .optional()
        .default('tunai'),
    customerWa: z.string().trim().max(30).optional().nullable(),
    notes: z.string().trim().max(500).optional().nullable()
}));

module.exports = {
    transactionPaySchema
};
