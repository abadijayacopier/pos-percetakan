const { z } = require('zod');

const ALLOWED_ROLES = ['admin', 'kasir', 'operator', 'teknisi', 'desainer'];

const createUserSchema = z.object({
    name: z.string()
        .trim()
        .min(2, 'Nama minimal 2 karakter')
        .max(100, 'Nama maksimal 100 karakter'),
    username: z.string()
        .trim()
        .min(3, 'Username minimal 3 karakter')
        .max(50, 'Username maksimal 50 karakter')
        .regex(/^[a-zA-Z0-9_.-]+$/, 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung'),
    password: z.string()
        .min(6, 'Password minimal 6 karakter')
        .max(128, 'Password maksimal 128 karakter')
        .refine((v) => v.trim().length >= 6, 'Password minimal 6 karakter non-spasi'),
    role: z.enum(ALLOWED_ROLES, {
        message: 'Role pengguna tidak valid'
    }),
    isActive: z.boolean().optional().default(true)
});

const updateUserSchema = z.object({
    name: z.string()
        .trim()
        .min(2, 'Nama minimal 2 karakter')
        .max(100, 'Nama maksimal 100 karakter'),
    username: z.string()
        .trim()
        .min(3, 'Username minimal 3 karakter')
        .max(50, 'Username maksimal 50 karakter')
        .regex(/^[a-zA-Z0-9_.-]+$/, 'Username hanya boleh berisi huruf, angka, titik, garis bawah, atau tanda hubung'),
    password: z.union([
        z.string()
            .min(6, 'Password minimal 6 karakter')
            .max(128, 'Password maksimal 128 karakter')
            .refine((v) => v.trim().length >= 6, 'Password minimal 6 karakter non-spasi'),
        z.literal('')
    ]).optional(),
    role: z.enum(ALLOWED_ROLES, {
        message: 'Role pengguna tidak valid'
    }),
    isActive: z.boolean().optional()
});

module.exports = {
    ALLOWED_ROLES,
    createUserSchema,
    updateUserSchema
};
