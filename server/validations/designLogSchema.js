const { z } = require('zod');

const startDesignLogSchema = z.object({
    order_item_id: z.string().trim().min(1, 'order_item_id wajib diisi').max(60),
    catatan: z.string().trim().max(1000).optional().nullable()
});

const stopDesignLogSchema = z.object({
    catatan: z.string().trim().max(1000).optional().nullable()
});

module.exports = {
    startDesignLogSchema,
    stopDesignLogSchema
};
