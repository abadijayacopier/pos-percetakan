const { z } = require('zod');

const trimOrEmpty = (v) => {
    if (v === null || v === undefined) return '';
    return typeof v === 'string' ? v.trim() : v;
};

const supplierSchema = z.object({
    name: z.string({ message: 'Nama supplier wajib diisi' })
        .trim()
        .min(2, 'Nama supplier minimal 2 karakter')
        .max(100, 'Nama supplier maksimal 100 karakter'),
    contact_person: z.preprocess(
        trimOrEmpty,
        z.string().max(100, 'Nama kontak maksimal 100 karakter')
    ),
    phone: z.preprocess(
        trimOrEmpty,
        z.union([
            z.literal(''),
            z.string().regex(/^[0-9+\s()-]{6,20}$/, 'Nomor telepon supplier tidak valid')
        ])
    ),
    address: z.preprocess(
        trimOrEmpty,
        z.string().max(500, 'Alamat maksimal 500 karakter')
    ),
    notes: z.preprocess(
        trimOrEmpty,
        z.string().max(500, 'Catatan maksimal 500 karakter')
    )
});

module.exports = {
    supplierSchema
};
