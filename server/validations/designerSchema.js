const { z } = require('zod');

const createDesignerSchema = z.object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100),
    username: z.string()
        .trim()
        .min(3, 'Username minimal 3 karakter')
        .max(50)
        .regex(/^[a-zA-Z0-9_.-]+$/, 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung'),
    password: z.string()
        .min(6, 'Password minimal 6 karakter')
        .max(128)
        .refine((v) => v.trim().length >= 6, 'Password minimal 6 karakter non-spasi')
});

const updateDesignerSchema = z.object({
    name: z.string().trim().min(2, 'Nama minimal 2 karakter').max(100).optional(),
    username: z.string()
        .trim()
        .min(3, 'Username minimal 3 karakter')
        .max(50)
        .regex(/^[a-zA-Z0-9_.-]+$/, 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung')
        .optional(),
    password: z.union([
        z.string()
            .min(6, 'Password minimal 6 karakter')
            .max(128)
            .refine((v) => v.trim().length >= 6, 'Password minimal 6 karakter non-spasi'),
        z.literal('')
    ]).optional().nullable(),
    is_active: z.union([z.boolean(), z.number().int().min(0).max(1)]).optional(),
    isActive: z.boolean().optional()
}).refine((obj) => Object.keys(obj).length > 0, {
    message: 'Minimal satu field harus diperbarui'
});

const assignDesignerSchema = z.object({
    task_id: z.string().trim().min(1, 'Task ID wajib diisi').max(60),
    designer_id: z.string().trim().min(1, 'Designer ID wajib diisi').max(60)
});

const finishDesignTaskSchema = z.object({
    catatan: z.string().trim().max(1000).optional().nullable(),
    file_hasil_desain: z.string().trim().max(500).optional().nullable()
});

module.exports = {
    createDesignerSchema,
    updateDesignerSchema,
    assignDesignerSchema,
    finishDesignTaskSchema
};
