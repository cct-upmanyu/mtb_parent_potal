'use strict';

const express = require('express');
const { randomUUID } = require('node:crypto');
const { z } = require('zod');
const { requireAuth, requireRole, requireGuideTripScope, HttpError } = require('../auth/middleware');
const { writeAuditEvent } = require('../audit/write');
const { idempotentCreate, assertGuideEditWindow } = require('./write-policy');

const updateSchema = z.object({ type: z.enum(['Location check-in', 'Delay', 'Itinerary change', 'Safe arrival', 'General note']), placeName: z.string().trim().min(1).max(120), city: z.string().trim().min(1).max(80), note: z.string().max(280).optional().default(''), lat: z.number().min(-90).max(90).nullable().optional(), lng: z.number().min(-180).max(180).nullable().optional() }).strict();
const editSchema = z.object({ placeName: z.string().trim().min(1).max(120).optional(), city: z.string().trim().min(1).max(80).optional(), note: z.string().max(280).optional(), type: z.enum(['Location check-in', 'Delay', 'Itinerary change', 'Safe arrival', 'General note']).optional() }).strict();
const photoInitSchema = z.object({ name: z.string().min(1).max(180), mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'video/mp4']), size: z.number().int().positive().max(100 * 1024 * 1024), day: z.number().int().min(1).max(60), placeName: z.string().max(120).default(''), caption: z.string().max(120).default(''), taggedStudentNames: z.array(z.string().max(80)).max(24).default([]) }).strict();
const geocodeSchema = z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).strict();
function parse(schema, value) { try { return schema.parse(value); } catch (error) { if (error instanceof z.ZodError) throw new HttpError(400, 'VALIDATION_ERROR', 'The request data is invalid.'); throw error; } }
function tableRows(rows, table) { return (rows || []).map(row => row[table] || row); }
function guideTripView(trip, includePlan = false) {
  const safe = { id: trip.id, tourId: trip.tourId, title: trip.title, destination: trip.destination, school: trip.school, startDate: trip.startDate, endDate: trip.endDate, status: trip.status, travellerCount: trip.travellerCount };
  if (includePlan) { safe.itinerary = Array.isArray(trip.itinerary) ? trip.itinerary.map(day => ({ day: day.day, date: day.date, blocks: (day.blocks || []).map(block => ({ time: block.time, place: block.place, city: block.city })) })) : []; safe.contacts = (trip.contacts || []).map(contact => ({ label: contact.label, phone: contact.phone })); }
  return safe;
}
function createGuideRouter({ tripSource, geocodingProvider }) {
  const router = express.Router();
  router.use(requireAuth(), requireRole('Guide'));
  const scope = requireGuideTripScope({ tripSource });

  router.post('/geocode/reverse', async (req, res, next) => { try { const input = parse(geocodeSchema, req.body || {}); res.json(await geocodingProvider.reverse(input)); } catch (error) { next(error); } });

  router.get('/trips', async (req, res, next) => {
    try { res.json({ items: (await tripSource.listAssignedTrips(req.auth.userId)).map(trip => guideTripView(trip)) }); } catch (error) { next(error); }
  });
  router.get('/trips/:tripId', scope, async (req, res, next) => {
    try { const safeTrip = guideTripView(req.guideTrip, true); const plan = safeTrip.itinerary; const today = new Date().toISOString().slice(0, 10); const todayPlan = plan.find(day => day.date === today) || plan[0] || { day: 1, date: today, blocks: [] }; res.json({ trip: safeTrip, todayPlan, dayNumber: Math.max(1, plan.findIndex(day => day.date === today) + 1), totalDays: plan.length || 1 }); } catch (error) { next(error); }
  });
  router.get('/trips/:tripId/roster-names', scope, async (req, res, next) => {
    try { const rows = await tripSource.getRosterNames(req.params.tripId); res.json({ items: rows.map(row => ({ firstName: row.firstName, className: row.className })) }); } catch (error) { next(error); }
  });
  router.get('/trips/:tripId/updates', scope, async (req, res, next) => {
    try { const tripId = Number(req.params.tripId); if (!Number.isSafeInteger(tripId)) return res.json({ items: [] }); const rows = await req.catalyst.zcql().executeZCQLQuery(`SELECT * FROM live_updates WHERE trip_id = ${tripId} ORDER BY created_at DESC LIMIT 200`); res.json({ items: tableRows(rows, 'live_updates').filter(row => !row.deleted_at) }); } catch (error) { next(error); }
  });
  router.post('/trips/:tripId/updates', scope, async (req, res, next) => {
    try {
      const input = parse(updateSchema, req.body || {}); const key = String(req.get('Idempotency-Key') || '');
      const tripId = Number(req.params.tripId); if (!Number.isSafeInteger(tripId)) throw new HttpError(400, 'INVALID_TRIP', 'Trip ID must be a Data Store ROWID.');
      if (!/^[A-Za-z0-9_-]{12,100}$/.test(key)) throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key header is required.');
      const priorRows = await req.catalyst.zcql().executeZCQLQuery(`SELECT * FROM live_updates WHERE idempotency_key = '${key}' LIMIT 1`);
      const prior = tableRows(priorRows, 'live_updates')[0]; if (prior) return res.status(200).json({ item: prior, duplicate: true });
      if (input.type === 'Location check-in') {
        const recentRows = await req.catalyst.zcql().executeZCQLQuery(`SELECT ROWID FROM live_updates WHERE trip_id = ${tripId} AND created_by = '${req.auth.userId}' AND type = 'Location check-in' AND created_at >= '${new Date(Date.now() - 120_000).toISOString()}' LIMIT 1`);
        if (recentRows?.length) throw new HttpError(429, 'LOCATION_RATE_LIMIT', 'Please wait two minutes before sending another location check-in.');
      }
      const row = { update_id: randomUUID(), trip_id: tripId, type: input.type, place_name: input.placeName, city: input.city, lat: input.lat ?? null, lng: input.lng ?? null, note: input.note, created_by: req.auth.userId, created_at: new Date().toISOString(), edited_at: '', deleted_at: '', idempotency_key: key };
      const result = await idempotentCreate(key, async () => { const rows = await req.catalyst.zcql().executeZCQLQuery(`SELECT * FROM live_updates WHERE idempotency_key = '${key}' LIMIT 1`); return tableRows(rows, 'live_updates')[0]; }, async () => { const inserted = await req.catalyst.datastore().table('live_updates').insertRow(row); return { ...row, ROWID: inserted?.ROWID || inserted?.data?.ROWID }; });
      if (result.duplicate) return res.status(200).json({ item: result.item, duplicate: true });
      const item = result.item;
      await writeAuditEvent(req, { action: 'guide.update.create', entityType: 'live_update', entityId: item.update_id, after: { tripId, type: item.type, placeName: item.place_name, city: item.city } });
      res.status(201).json({ item });
    } catch (error) { next(error); }
  });
  router.patch('/trips/:tripId/updates/:id', scope, async (req, res, next) => {
    try {
      const input = parse(editSchema, req.body || {}); const updateId = String(req.params.id).replace(/'/g, "''");
      const rows = await req.catalyst.zcql().executeZCQLQuery(`SELECT * FROM live_updates WHERE update_id = '${updateId}' LIMIT 1`); const old = tableRows(rows, 'live_updates')[0];
      if (!old || String(old.trip_id) !== String(req.params.tripId)) throw new HttpError(404, 'UPDATE_NOT_FOUND', 'Update was not found.');
      assertGuideEditWindow(old, req.auth.userId);
      const changes = { ...(input.type !== undefined ? { type: input.type } : {}), ...(input.placeName !== undefined ? { place_name: input.placeName } : {}), ...(input.city !== undefined ? { city: input.city } : {}), ...(input.note !== undefined ? { note: input.note } : {}), edited_at: new Date().toISOString() }; await req.catalyst.datastore().table('live_updates').updateRow({ ROWID: old.ROWID, ...changes });
      await writeAuditEvent(req, { action: 'guide.update.edit', entityType: 'live_update', entityId: req.params.id, before: { type: old.type, placeName: old.place_name, city: old.city }, after: changes }); res.json({ item: { ...old, ...changes } });
    } catch (error) { next(error); }
  });
  router.delete('/trips/:tripId/updates/:id', scope, async (req, res, next) => {
    try {
      const updateId = String(req.params.id).replace(/'/g, "''"); const rows = await req.catalyst.zcql().executeZCQLQuery(`SELECT * FROM live_updates WHERE update_id = '${updateId}' LIMIT 1`); const old = tableRows(rows, 'live_updates')[0];
      if (!old || String(old.trip_id) !== String(req.params.tripId)) throw new HttpError(404, 'UPDATE_NOT_FOUND', 'Update was not found.');
      assertGuideEditWindow(old, req.auth.userId);
      const deletedAt = new Date().toISOString(); await req.catalyst.datastore().table('live_updates').updateRow({ ROWID: old.ROWID, deleted_at: deletedAt });
      await writeAuditEvent(req, { action: 'guide.update.delete', entityType: 'live_update', entityId: req.params.id, before: { type: old.type, placeName: old.place_name, city: old.city }, after: { deleted_at: deletedAt } }); res.sendStatus(204);
    } catch (error) { next(error); }
  });
  router.post('/trips/:tripId/photos/init', scope, async (req, res, next) => {
    try { parse(photoInitSchema, req.body || {}); throw new HttpError(503, 'MEDIA_STORAGE_NOT_CONFIGURED', 'Private photo storage is not configured. Use mock mode for the guide photo demo.'); } catch (error) { next(error); }
  });
  router.get('/trips/:tripId/photos', scope, async (req, res, next) => {
    try { const tripId = Number(req.params.tripId); if (!Number.isSafeInteger(tripId)) return res.json({ items: [] }); const rows = await req.catalyst.zcql().executeZCQLQuery(`SELECT * FROM gallery_media WHERE trip_id = ${tripId} ORDER BY created_at DESC LIMIT 200`); res.json({ items: tableRows(rows, 'gallery_media').filter(row => !row.deleted_at) }); } catch (error) { next(error); }
  });
  router.all('/trips/:tripId/photos/*', scope, (_req, _res, next) => next(new HttpError(503, 'MEDIA_STORAGE_NOT_CONFIGURED', 'Private photo storage is not configured.')));
  return router;
}

module.exports = { createGuideRouter, updateSchema, photoInitSchema };
