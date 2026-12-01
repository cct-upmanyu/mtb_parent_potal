'use strict';

function createCorsMiddleware(configuredOrigins = process.env.ALLOWED_ORIGINS || '', options = {}) {
  const allowedOrigins = new Set(configuredOrigins.split(',').map(origin => origin.trim()).filter(Boolean));
  const platformManaged = options.platformManaged === true;
  return function corsMiddleware(req, res, next) {
    const origin = req.get('origin');
    if (origin && allowedOrigins.has(origin)) {
      // Catalyst's gateway already emits these headers. Duplicating them here
      // makes browsers reject the response as a CORS network error.
      if (!platformManaged) {
        res.set('Access-Control-Allow-Origin', origin);
        res.set('Vary', 'Origin');
        res.set('Access-Control-Allow-Credentials', 'true');
      }
    } else if (origin) {
      console.warn('[MTB-AUTH]', JSON.stringify({ event: 'auth_error', reason: 'ORIGIN_NOT_ALLOWED', origin }));
      return res.status(403).json({ success: false, error: { code: 'ORIGIN_NOT_ALLOWED', message: 'This origin is not allowed.' }, reason: 'ORIGIN_NOT_ALLOWED' });
    }
    res.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Portal-Session, X-MTB-Bootstrap-Secret, Idempotency-Key');
    res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE, OPTIONS');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    return next();
  };
}

module.exports = { createCorsMiddleware };
