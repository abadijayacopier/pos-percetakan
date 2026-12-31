const { z } = require('zod');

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

const requiredInt = (minVal, msg) => z.preprocess(
    (v) => toStrictNumber(v),
    z.number({ message: msg }).refine(Number.isInteger, msg).min(minVal, msg)
);

const optionalNullableInt = (minVal, msg) => z.preprocess(
    (v) => {
        if (v === undefined || v === null) return null;
        if (typeof v === 'string' && v.trim() === '') return null;
        return toStrictNumber(v);
    },
    z.number({ message: msg }).refine(Number.isInteger, msg).min(minVal, msg).nullable()
);

const optionalNumberRange = (minVal, maxVal, defaultVal, msg) => z.preprocess(
    (v) => {
        if (v === undefined || v === null) return defaultVal;
        if (typeof v === 'string' && v.trim() === '') return defaultVal;
        return toStrictNumber(v);
    },
    z.number({ message: msg }).refine(Number.isFinite, msg).min(minVal, msg).max(maxVal, msg)
);

const requiredNonNegNumber = (msg) => z.preprocess(
    (v) => toStrictNumber(v),
    z.number({ message: msg }).refine(Number.isFinite, msg).min(0, msg)
);

const requiredPositiveNumber = (msg) => z.preprocess(
    (v) => toStrictNumber(v),
    z.number({ message: msg }).refine(Number.isFinite, msg).gt(0, msg)
);

const pricingRuleItemSchema = z.object({
    min_kuantitas: requiredInt(1, 'Kuantitas minimum harus bilangan bulat >= 1'),
    max_kuantitas: optionalNullableInt(1, 'Kuantitas maksimum harus bilangan bulat >= 1'),
    diskon_persen: optionalNumberRange(0, 100, 0, 'Diskon persen harus antara 0 sampai 100'),
    harga_per_unit_akhir: requiredNonNegNumber('Harga per unit akhir harus berupa angka >= 0')
}).superRefine((val, ctx) => {
    if (val.max_kuantitas !== null && val.max_kuantitas < val.min_kuantitas) {
        ctx.addIssue({
            code: 'custom',
            path: ['max_kuantitas'],
            message: 'Kuantitas maksimum tidak boleh kurang dari kuantitas minimum'
        });
    }
});

const pricingRulesSchema = z.object({
    product_id: z.string({ message: 'ID produk wajib diisi' })
        .trim()
        .min(1, 'ID produk wajib diisi'),
    rules: z.array(pricingRuleItemSchema, { message: 'Daftar aturan harga tidak valid' })
});

const pricingCalculateSchema = z.object({
    product_id: z.string({ message: 'ID produk wajib diisi' })
        .trim()
        .min(1, 'ID produk wajib diisi'),
    quantity: requiredPositiveNumber('Kuantitas harus lebih dari 0')
});

module.exports = {
    pricingRuleItemSchema,
    pricingRulesSchema,
    pricingCalculateSchema
};
