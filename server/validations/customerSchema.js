const { z } = require('zod');

const trimOrEmpty = (v) => {
    if (v === null || v === undefined) return '';
    return typeof v === 'string' ? v.trim() : v;
};

const customerSchema = z.object({
    name: z.string({ message: 'Nama pelanggan wajib diisi' })
        .trim()
        .min(3, 'Nama pelanggan minimal 3 karakter')
        .max(100, 'Nama pelanggan maksimal 100 karakter'),
    phone: z.preprocess(
        trimOrEmpty,
        z.union([
            z.literal(''),
            z.string()
                .regex(/^[0-9+\s-]+$/, 'Nomor telepon hanya boleh berisi angka, spasi, +, atau -')
                .min(10, 'Nomor telepon minimal 10 digit')
                .max(20, 'Nomor telepon maksimal 20 digit')
        ])
    ),
    address: z.preprocess(
        trimOrEmpty,
        z.string().max(255, 'Alamat maksimal 255 karakter')
    ),
    type: z.preprocess(
        (v) => (v === undefined || v === null || v === '' ? 'walkin' : typeof v === 'string' ? v.trim() : v),
        z.enum(['walkin', 'corporate', 'vip', 'service'], {
            message: 'Tipe pelanggan tidak valid'
        })
    ),
    company: z.preprocess(
        trimOrEmpty,
        z.string().max(100, 'Nama perusahaan maksimal 100 karakter')
    )
});

module.exports = {
    customerSchema
};
