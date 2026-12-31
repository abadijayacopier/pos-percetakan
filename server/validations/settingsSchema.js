const { z } = require('zod');

const RESERVED_SETTING_KEYS = new Set(['license_key', 'install_date']);

const settingItemSchema = z.object({
    key: z.string()
        .trim()
        .min(1, 'Kunci pengaturan wajib diisi')
        .max(100, 'Kunci pengaturan maksimal 100 karakter')
        .regex(/^[a-zA-Z0-9_]+$/, 'Kunci pengaturan hanya boleh berisi huruf, angka, dan garis bawah'),
    value: z.union([z.string(), z.number(), z.boolean(), z.null()])
        .transform((val) => (val === null || val === undefined ? '' : String(val)))
});

const updateSettingsSchema = z.array(settingItemSchema)
    .min(1, 'Minimal satu pengaturan harus dikirim')
    .superRefine((items, ctx) => {
        items.forEach((item, idx) => {
            if (RESERVED_SETTING_KEYS.has(String(item.key || '').toLowerCase())) {
                ctx.addIssue({
                    code: 'custom',
                    path: [idx, 'key'],
                    message: `Kunci pengaturan '${item.key}' dilindungi dan tidak dapat diubah di sini`
                });
            }
        });
    });

const masterOptionSchema = z.object({
    type: z.enum(['kategori_bahan', 'satuan_unit'], {
        message: 'Tipe opsi master tidak valid (gunakan kategori_bahan atau satuan_unit)'
    }),
    value: z.string()
        .trim()
        .min(1, 'Nilai opsi wajib diisi')
        .max(60, 'Nilai opsi maksimal 60 karakter')
});

const licenseKeySchema = z.object({
    licenseKey: z.string()
        .trim()
        .min(1, 'Kode lisensi diperlukan')
        .max(512, 'Kode lisensi terlalu panjang')
});

const exportProjectSchema = z.object({
    password: z.string()
        .min(1, 'Password diperlukan')
        .max(128, 'Password maksimal 128 karakter')
});

const telegramReportSchema = z.object({
    type: z.enum(['daily', 'stock'], {
        message: 'Tipe laporan tidak valid'
    })
});

const testTelegramSchema = z.object({
    telegram_bot_token: z.string()
        .trim()
        .min(1, 'Telegram bot token wajib diisi')
        .max(255, 'Telegram bot token terlalu panjang'),
    telegram_chat_id: z.union([z.string(), z.number()])
        .transform((v) => String(v).trim())
        .refine((v) => v.length >= 1 && v.length <= 100, {
            message: 'Telegram chat ID wajib diisi (maksimal 100 karakter)'
        })
});

module.exports = {
    RESERVED_SETTING_KEYS,
    updateSettingsSchema,
    masterOptionSchema,
    licenseKeySchema,
    exportProjectSchema,
    telegramReportSchema,
    testTelegramSchema
};
