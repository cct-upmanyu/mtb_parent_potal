'use strict';

const express = require('express');
const catalyst = require('zcatalyst-sdk-node');
const { requireAuth, requireRole, errorHandler } = require('./src/auth/middleware');
const { createAdminRouter } = require('./src/admin/routes');
const { rateLimit } = require('./src/middleware/rate-limit');
const { createGuideRouter } = require('./src/guide/routes');
const { createTripSource } = require('./src/guide/trip-source');
const { createGeocodingProvider } = require('./src/guide/geocoding');
const { createPortalAuthRouter, apiError: portalAuthErrorHandler } = require('./src/auth/portal-routes');
const { createCorsMiddleware } = require('./src/middleware/cors');
const { createParentDataRouter } = require('./src/data/parent-routes');

const app = express();
app.use((req, _res, next) => {
  console.log('[MTB-AUTH]', JSON.stringify({ event: 'request_received', method: req.method, path: req.originalUrl.split('?')[0], origin: req.get('origin') || null, cookie_present: Boolean(req.get('cookie')), authorization_present: Boolean(req.get('authorization')) }));
  next();
});
app.use(createCorsMiddleware(undefined, { platformManaged: true }));
app.use(express.json({ limit: '2mb' }));

// Catalyst context is used for Data Store access only. Portal identity and roles
// are verified from app-managed Portal_Credentials sessions in the route guards.
app.use(async (req, res, next) => {
  try { req.catalyst = catalyst.initialize(req); next(); }
  catch (err) { next(err); }
});
app.use('/', createPortalAuthRouter());
app.use((error, req, res, next) => {
  const pathname = req.originalUrl.split('?')[0];
  if (pathname === '/create-user' || pathname === '/check-role' || pathname === '/user-profile' || pathname.startsWith('/users/')) return portalAuthErrorHandler(error, req, res, next);
  return next(error);
});
app.get('/api/health', (_req, res) => res.json({ ok: true, service: 'backend' }));
app.use('/api/admin', requireAuth(), requireRole('Super Admin', 'Travel Manager', 'Accounts', 'Visa Officer'), rateLimit({ windowMs: 60_000, max: 60 }), createAdminRouter());
app.use('/api/guide/trips/:tripId/photos', rateLimit({ windowMs: 60_000, max: 12 }));
app.use('/api/guide', rateLimit({ windowMs: 60_000, max: 60 }), createGuideRouter({ tripSource: createTripSource(), geocodingProvider: createGeocodingProvider() }));
app.use('/api/uploads', rateLimit({ windowMs: 60_000, max: 12 }));
app.use('/api/notifications', rateLimit({ windowMs: 60_000, max: 30 }));
app.use('/api/payments', requireAuth(), requireRole('Super Admin', 'Accounts'));
app.use('/api/documents', requireAuth(), requireRole('Super Admin', 'Travel Manager', 'Visa Officer'));
app.use('/api/visa', requireAuth(), requireRole('Super Admin', 'Visa Officer'));
app.use('/api', createParentDataRouter());
app.use(errorHandler);

module.exports = (req, res) => app(req, res);
