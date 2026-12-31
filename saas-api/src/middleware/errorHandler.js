'use strict';

function notFoundHandler(req, res) {
  res.status(404).json({ message: `Endpoint tidak ditemukan: ${req.method} ${req.originalUrl}` });
}

function errorHandler(err, req, res, _next) {
  const status = err.status || (err.name === 'ZodError' ? 400 : 500);

  if (err.name === 'ZodError') {
    return res.status(400).json({
      message: 'Validasi data gagal.',
      errors: err.errors.map((e) => ({ path: e.path.join('.'), message: e.message })),
    });
  }

  if (err.code === '23505') {
    return res.status(409).json({ message: 'Data duplikat sudah terdaftar.' });
  }

  if (status >= 500) {
    console.error('[API ERROR]', err);
  }

  return res.status(status).json({
    message: err.message || 'Terjadi kesalahan pada server.',
  });
}

module.exports = { notFoundHandler, errorHandler };
