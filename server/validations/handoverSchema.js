const { z } = require('zod');

const createHandoverSchema = z.object({
    transactionId: z.string().trim().min(1, 'ID transaksi wajib diisi').max(60),
    invoiceNo: z.string().trim().max(100).optional().nullable(),
    customerName: z.string().trim().max(150).optional().nullable(),
    receiverName: z.string().trim().min(1, 'Nama penerima wajib diisi').max(150),
    receiverPhone: z.string().trim().max(30).optional().nullable(),
    notes: z.string().trim().max(1000).optional().nullable(),
    handoverDate: z.string().trim().max(50).optional().nullable(),
    handoverBy: z.string().trim().max(150).optional().nullable()
});

const updateHandoverSchema = z.object({
    receiverName: z.string().trim().min(1, 'Nama penerima wajib diisi').max(150).optional(),
    receiverPhone: z.string().trim().max(30).optional().nullable(),
    notes: z.string().trim().max(1000).optional().nullable(),
    handoverDate: z.string().trim().max(50).optional().nullable(),
    handoverBy: z.string().trim().max(150).optional().nullable()
}).refine((obj) => Object.keys(obj).length > 0, {
    message: 'Minimal satu field harus diperbarui'
});

module.exports = {
    createHandoverSchema,
    updateHandoverSchema
};
