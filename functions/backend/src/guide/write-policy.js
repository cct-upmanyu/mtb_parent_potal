'use strict';

const { HttpError } = require('../auth/middleware');

async function idempotentCreate(key, findExisting, createRecord) {
  if (!/^[A-Za-z0-9_-]{12,100}$/.test(String(key || ''))) throw new HttpError(400, 'IDEMPOTENCY_KEY_REQUIRED', 'A valid Idempotency-Key header is required.');
  const existing = await findExisting(key);
  if (existing) return { item: existing, duplicate: true };
  try { return { item: await createRecord(), duplicate: false }; }
  catch (error) { const raced = await findExisting(key); if (raced) return { item: raced, duplicate: true }; throw error; }
}

function assertGuideEditWindow(record, userId, now = Date.now(), windowMs = 10 * 60_000) {
  const age = record ? now - new Date(record.created_at).getTime() : Number.NaN;
  if (!record || String(record.created_by) !== String(userId) || !Number.isFinite(age) || age < 0 || age > windowMs) throw new HttpError(403, 'EDIT_WINDOW_CLOSED', 'This item can no longer be changed.');
  return true;
}

module.exports = { idempotentCreate, assertGuideEditWindow };
