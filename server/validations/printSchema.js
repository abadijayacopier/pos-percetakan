const { z } = require('zod');

const PRINTER_NAME_REGEX = /^[a-zA-Z0-9 _.():/\\-]+$/;
const NO_CONTROL_WHITESPACE_REGEX = /^[^\r\n\t\v\f]*$/;
const ALLOWED_PAPER_SIZES = ['A4', 'A5', 'Folio', 'Letter', 'standard', 'half', 'wartel'];

const printerNameSchema = z.string()
    .regex(NO_CONTROL_WHITESPACE_REGEX, 'Nama printer mengandung karakter tidak diizinkan')
    .trim()
    .min(1, 'Nama printer wajib diisi')
    .max(128, 'Nama printer maksimal 128 karakter')
    .regex(PRINTER_NAME_REGEX, 'Nama printer mengandung karakter tidak diizinkan');

const receiptPrintSchema = z.object({
    text: z.string()
        .min(1, 'Format teks struk wajib diisi')
        .max(200000, 'Teks struk terlalu panjang'),
    printerName: printerNameSchema,
    raw: z.boolean().optional().default(false),
    mode: z.enum(['normal', 'inkjet', 'raw']).optional().default('normal'),
    paperSize: z.enum(ALLOWED_PAPER_SIZES, {
        message: 'Ukuran kertas tidak valid'
    }).optional().default('A4')
});

const openDrawerSchema = z.object({
    printerName: printerNameSchema
});

module.exports = {
    PRINTER_NAME_REGEX,
    ALLOWED_PAPER_SIZES,
    receiptPrintSchema,
    openDrawerSchema
};
