'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { requireRole, requireGuideTripScope, HttpError } = require('../src/auth/middleware');
const { MockTripSource } = require('../src/guide/trip-source');
const { MockGeocodingProvider } = require('../src/guide/geocoding');
const { createGuideRouter } = require('../src/guide/routes');
const { createAdminRouter } = require('../src/admin/routes');
const { errorHandler } = require('../src/auth/middleware');
const { updateSchema } = require('../src/guide/routes');
const { rateLimit } = require('../src/middleware/rate-limit');
const { validateMagicBytes, stripJpegExif } = require('../src/guide/media');
const { shouldNotifyParent } = require('../src/guide/notification-policy');
const { idempotentCreate, assertGuideEditWindow } = require('../src/guide/write-policy');
const { getTripPhase, getPostingWindow } = require('../src/guide/trip-phase');

function runMiddleware(middleware, req) { return new Promise(resolve => middleware(req, {}, error => resolve(error || null))); }

test('backend trip phase and posting-window helpers match IST calendar semantics', () => {
  const trip = { startDate: '2026-11-25', endDate: '2026-12-03' };
  assert.equal(getTripPhase(trip, new Date('2026-11-18T12:00:00+05:30')), 'departing_soon');
  assert.equal(getTripPhase(trip, new Date('2026-11-25T00:00:00+05:30')), 'in_progress');
  assert.equal(getTripPhase(trip, new Date('2026-12-04T00:00:00+05:30')), 'completed');
  assert.equal(getPostingWindow(trip, new Date('2026-11-23T18:30:00Z')), 'open');
  assert.equal(getPostingWindow(trip, new Date('2026-12-05T18:30:00Z')), 'closed');
});

test('Guide is rejected by admin and parent-only role guards; Parent is rejected by guide guard', async () => {
  const adminRoles = requireRole('Super Admin', 'Travel Manager', 'Accounts', 'Visa Officer');
  assert.equal((await runMiddleware(adminRoles, { auth: { role: 'Guide' } })).status, 403);
  const guideRoles = requireRole('Guide');
  assert.equal((await runMiddleware(guideRoles, { auth: { role: 'Parent' } })).status, 403);
  assert.equal((await runMiddleware(requireRole('Parent'), { auth: { role: 'Guide' } })).status, 403);
});

test('HTTP route guards return 403 across guide, admin, finance, documents, visa and parent APIs', async t => {
  const app=express();app.use((req,_res,next)=>{req.auth={userId:'1000000001',profileId:'1',role:req.get('x-test-role')};req.catalyst={};next()});
  app.use('/api/admin',requireRole('Super Admin','Travel Manager','Accounts','Visa Officer'),createAdminRouter());
  app.use('/api/guide',createGuideRouter({tripSource:new MockTripSource(),geocodingProvider:new MockGeocodingProvider()}));
  app.use('/api/payments',requireRole('Super Admin','Accounts'),(_req,res)=>res.sendStatus(200));
  app.use('/api/documents',requireRole('Super Admin','Travel Manager','Visa Officer'),(_req,res)=>res.sendStatus(200));
  app.use('/api/visa',requireRole('Super Admin','Visa Officer'),(_req,res)=>res.sendStatus(200));
  app.use('/api/students',requireRole('Parent'),(_req,res)=>res.sendStatus(200));app.use(errorHandler);
  const server=await new Promise(resolve=>{const listener=app.listen(0,'127.0.0.1',()=>resolve(listener))});t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}`;
  for(const [role,path] of [['Guide','/api/admin/me'],['Guide','/api/payments'],['Guide','/api/documents'],['Guide','/api/visa'],['Guide','/api/students'],['Parent','/api/guide/trips'],['Super Admin','/api/guide/trips']]){
    const response=await fetch(base+path,{headers:{'x-test-role':role}});assert.equal(response.status,403,`${role} -> ${path}`)
  }
});

test('Guide scope allows assigned trip and rejects unassigned trip', async () => {
  const source = new MockTripSource(); const guard = requireGuideTripScope({ tripSource: source, now: () => new Date() });
  const assigned = await runMiddleware(guard, { auth: { role: 'Guide', userId: process.env.GUIDE_DEMO_USER_ID || '1000000001' }, params: { tripId: 'trip-jpn-2026' } });
  assert.equal(assigned, null);
  const unassigned = await runMiddleware(guard, { auth: { role: 'Guide', userId: '1000000002' }, params: { tripId: 'trip-jpn-2026' } });
  assert.equal(unassigned.code, 'TRIP_SCOPE_DENIED');
});

test('Guide scope rejects trips beyond the configured post-return window', async () => {
  const source = { isAssigned: async () => true, getTrip: async () => ({ id: 'old', status: 'Completed', startDate: '2025-01-01', endDate: '2025-01-02' }) };
  const guard = requireGuideTripScope({ tripSource: source, now: () => new Date('2025-01-05T00:00:00Z') });
  const error = await runMiddleware(guard, { auth: { role: 'Guide', userId: '123' }, params: { tripId: 'old' } });
  assert.equal(error.code, 'TRIP_WINDOW_CLOSED');
  const staleInProgress = { isAssigned: async () => true, getTrip: async () => ({ id: 'stale', status: 'In progress', startDate: '2025-01-01', endDate: '2025-01-02' }) };
  const staleError = await runMiddleware(requireGuideTripScope({ tripSource: staleInProgress, now: () => new Date('2025-01-05T00:00:00Z') }), { auth: { role: 'Guide', userId: '123' }, params: { tripId: 'stale' } });
  assert.equal(staleError.code, 'TRIP_WINDOW_CLOSED');
});

test('Update payload validates public place fields and rejects extra data', () => {
  const valid = updateSchema.parse({ type: 'Safe arrival', placeName: 'Narita Airport', city: 'Tokyo', note: 'We arrived safely', lat: 35.7, lng: 139.7 });
  assert.equal(valid.note, 'We arrived safely');
  assert.throws(() => updateSchema.parse({ type: 'Safe arrival', placeName: 'Airport', city: 'Tokyo', studentNames: ['Aarav'] }));
  assert.throws(() => updateSchema.parse({ type: 'Safe arrival', placeName: 'x', city: 'Tokyo', note: 'x'.repeat(281) }));
});

test('Posting with the same idempotency key creates one record, including concurrent retries', async () => {
  let record = null; let inserts = 0;
  const find = async () => record;
  const create = async () => { if (record) throw new Error('unique constraint'); inserts += 1; record = { update_id: 'one' }; return record; };
  const results = await Promise.all([idempotentCreate('same-key-1234', find, create), idempotentCreate('same-key-1234', find, create)]);
  assert.equal(inserts, 1);
  assert.deepEqual(results.map(result => result.item.update_id), ['one', 'one']);
  assert.equal(results.filter(result => result.duplicate).length, 1);
  await assert.rejects(idempotentCreate('bad', find, create), error => error.code === 'IDEMPOTENCY_KEY_REQUIRED');
});

test('Guide edits and undo are limited to own updates for ten minutes', () => {
  const record = { created_by: '42', created_at: '2026-01-01T00:00:00.000Z' };
  assert.equal(assertGuideEditWindow(record, '42', Date.parse(record.created_at) + 599_999), true);
  assert.throws(() => assertGuideEditWindow(record, '43', Date.parse(record.created_at) + 1_000), error => error.code === 'EDIT_WINDOW_CLOSED');
  assert.throws(() => assertGuideEditWindow(record, '42', Date.parse(record.created_at) + 600_001), error => error.code === 'EDIT_WINDOW_CLOSED');
});

test('Guide endpoints have a per-IP rate limit', () => {
  const limiter = rateLimit({ max: 1, windowMs: 30_000 }); let nextCalls = 0; let status = 200;
  const response = { set() { return this; }, status(code) { status = code; return this; }, json() { return this; } };
  limiter({ ip: 'test-ip' }, response, () => nextCalls++);
  limiter({ ip: 'test-ip' }, response, () => nextCalls++);
  assert.equal(nextCalls, 1); assert.equal(status, 429);
});

test('Media validation checks signatures and removes JPEG EXIF APP1 data', () => {
  const jpeg = Buffer.concat([Buffer.from([0xff,0xd8,0xff,0xe1,0x00,0x08]),Buffer.from('Exif\0\0'),Buffer.from([0xff,0xda,0x00,0x02,0x11,0x22,0xff,0xd9])]);
  assert.equal(validateMagicBytes(jpeg, 'image/jpeg'), true);
  const clean = stripJpegExif(jpeg);
  assert.equal(clean.includes(Buffer.from('Exif')), false);
  assert.throws(() => validateMagicBytes(Buffer.from('<html>'), 'image/jpeg'), error => error.code === 'MEDIA_TYPE_MISMATCH');
});

test('Notification policy caps ordinary updates but always includes delay and itinerary changes', () => {
  assert.equal(shouldNotifyParent({ type: 'General note', sentToday: 3 }), false);
  assert.equal(shouldNotifyParent({ type: 'Safe arrival', sentToday: 2 }), true);
  assert.equal(shouldNotifyParent({ type: 'Delay', sentToday: 9 }), true);
  assert.equal(shouldNotifyParent({ type: 'Itinerary change', sentToday: 9 }), true);
});
