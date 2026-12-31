'use strict';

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

const normalizeOptionalString = (v) => {
    if (v === undefined || v === null) return null;
    if (typeof v !== 'string') return v;
    const trimmed = v.trim();
    return trimmed === '' ? null : trimmed;
};

const openShiftSchema = z.preprocess((val) => {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return val;
    return {
        opening_cash: val.opening_cash ?? val.openingCash,
        notes: val.notes
    };
}, z.object({
    opening_cash: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Modal awal kas (opening_cash) wajib berupa angka >= 0' })
            .finite('Modal awal kas harus valid')
            .min(0, 'Modal awal kas tidak boleh negatif')
    ),
    notes: z.preprocess(normalizeOptionalString, z.string().max(500, 'Catatan maksimal 500 karakter').nullable().optional())
}));

const closeShiftSchema = z.preprocess((val) => {
    if (!val || typeof val !== 'object' || Array.isArray(val)) return val;
    return {
        closing_cash: val.closing_cash ?? val.closingCash,
        shift_id: val.shift_id ?? val.shiftId,
        notes: val.notes
    };
}, z.object({
    closing_cash: z.preprocess(
        toStrictNumber,
        z.number({ message: 'Kas akhir (closing_cash) wajib berupa angka >= 0' })
            .finite('Kas akhir harus valid')
            .min(0, 'Kas akhir tidak boleh negatif')
    ),
    shift_id: z.preprocess(
        (v) => (v === undefined || v === null || (typeof v === 'string' && v.trim() === '') ? undefined : typeof v === 'string' ? v.trim() : v),
        z.string().max(50).optional()
    ),
    notes: z.preprocess(normalizeOptionalString, z.string().max(500, 'Catatan maksimal 500 karakter').nullable().optional())
}));

module.exports = {
    openShiftSchema,
    closeShiftSchema
};
