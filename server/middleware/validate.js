// Middleware generic untuk memvalidasi request (body/query/params) dengan Zod schema
const validate = (schema, source = 'body') => {
    return (req, res, next) => {
        const result = schema.safeParse(req[source] ?? {});
        if (!result.success) {
            const issues = result.error?.issues || result.error?.errors || [];
            const details = issues.map((err) => ({
                path: Array.isArray(err.path) ? err.path.join('.') : String(err.path || ''),
                message: err.message
            }));

            return res.status(400).json({
                error: 'Validasi gagal',
                message: details[0]?.message || 'Validasi gagal',
                details
            });
        }

        req[source] = result.data;
        next();
    };
};

module.exports = { validate };
