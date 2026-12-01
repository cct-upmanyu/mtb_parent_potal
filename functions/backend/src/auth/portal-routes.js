'use strict';

const express = require('express');
const { z } = require('zod');
const { HttpError, requireAuth, requireRole } = require('./middleware');
const credentials = require('./credentials');
const { createEmailDelivery } = require('./email-delivery');
const { rateLimit } = require('../middleware/rate-limit');
const { createSetupToken, hashSetupToken, hashPassword, verifyPassword, issueAppSession, safeEqualText } = require('./app-session');
const { selectAll, escapeSqlString, numericRowId } = require('../data/query');
const { writeAuditEvent } = require('../audit/write');

const ROLES = ['Parent', 'Guide', 'Super Admin', 'Travel Manager', 'Accounts', 'Visa Officer'];
const emailSchema = z.string().trim().email().max(254).transform(value => value.toLowerCase());
const bootstrapSchema = z.object({ full_name: z.string().trim().min(2).max(100), email: emailSchema }).strict();
const createUserSchema = z.object({ full_name: z.string().trim().min(2).max(100), email: emailSchema, role: z.enum(ROLES), account_status: z.enum(['Pending', 'Active', 'Inactive']).default('Pending'), phone: z.string().trim().max(40).optional(), student_codes: z.array(z.string().trim().min(1).max(40)).max(100).optional(), trip_ids: z.array(z.string().regex(/^\d{1,20}$/)).max(100).optional() }).strict();
const loginSchema = z.object({ email: emailSchema, password: z.string().min(1).max(256) }).strict();
const setPasswordSchema = z.object({ token: z.string().min(32).max(256), password: z.string().min(12).max(128) }).strict();
const statusSchema = z.object({ account_status: z.enum(['Active', 'Inactive', 'Pending']) }).strict();
const profileSchema = z.object({ full_name: z.string().trim().min(2).max(100) }).strict();
const forgotSchema = z.object({ email: emailSchema }).strict();

function apiError(error, _req, res, next) {
  if (res.headersSent) return next(error);
  const rawStatus = Number.isInteger(error?.status) ? error.status : 500;
  const status = rawStatus >= 500 ? rawStatus : rawStatus;
  const code = error?.code || (status === 400 ? 'VALIDATION_ERROR' : 'INTERNAL_ERROR');
  const message = error instanceof HttpError ? error.message : status >= 500 ? 'The sign-in service is temporarily unavailable.' : 'The request could not be completed.';
  if (status >= 500) console.error('[MTB-AUTH]', JSON.stringify({ event: 'custom_auth_error', reason: code, status, error_name: error?.name || 'Error', error_message: error?.message || String(error) }));
  else console.warn('[MTB-AUTH]', JSON.stringify({ event: 'custom_auth_error', reason: code, status }));
  return res.status(status).json({ success: false, error: { code, message, details: [] }, reason: code });
}

function route(handler) { return (req, res, next) => Promise.resolve(handler(req, res)).catch(next); }
function catalystDateTime(date = new Date()) {
  const pad = (value, size = 2) => String(value).padStart(size, '0');
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())} ${pad(date.getUTCHours())}:${pad(date.getUTCMinutes())}:${pad(date.getUTCSeconds())}:${pad(date.getUTCMilliseconds(), 3)}`;
}
function catalystDateTimeMillis(value) {
  const text = String(value || '');
  const match = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2}):(\d{3})$/.exec(text);
  return match ? Date.parse(`${match[1]}T${match[2]}.${match[3]}Z`) : Date.parse(text);
}
function publicProfile(account, includeId = false) {
  return {
    ...(includeId ? { id: String(account.ROWID) } : {}),
    full_name: String(account.full_name || ''),
    email: String(account.email || ''),
    user_role: account.user_role,
    account_status: account.account_status,
    last_login: account.last_login || null,
  };
}
function setupFields(token, now = Date.now()) {
  return { password_setup_token_hash: hashSetupToken(token), password_setup_expires_at: catalystDateTime(new Date(now + 24 * 60 * 60 * 1000)) };
}
async function listAccounts(req) {
  try { return await credentials.listAll(req.catalyst.zcql()); }
  catch (error) { throw new HttpError(503, 'DATA_STORE_UNAVAILABLE', 'Portal account storage is unavailable.'); }
}
async function accountByEmail(req, email) {
  try { return await credentials.getByEmail(req.catalyst.zcql(), email); }
  catch { throw new HttpError(503, 'DATA_STORE_UNAVAILABLE', 'Portal account storage is unavailable.'); }
}
async function accountById(req, id) {
  try { return await credentials.getByRowId(req.catalyst.zcql(), id); }
  catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(503, 'DATA_STORE_UNAVAILABLE', 'Portal account storage is unavailable.');
  }
}
function updateTable(req) { return credentials.table(req.catalyst); }
function portalTokenHeader(req) { return req.get('x-mtb-bootstrap-secret') || ''; }
function requireSuperAdmin(req, _res, next) {
  if (req.auth?.role !== 'Super Admin') return next(new HttpError(403, 'FORBIDDEN', 'Super Admin access is required.'));
  next();
}

function createPortalAuthRouter() {
  const router = express.Router();

  router.post('/auth/login', rateLimit({ windowMs: 60_000, max: 8, key: req => `${req.ip || 'unknown'}:${String(req.body?.email || '').trim().toLowerCase()}` }), route(async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Enter a valid email address and password.');
    const { email, password } = parsed.data;
    const account = await accountByEmail(req, email);
    if (account && Number.isFinite(catalystDateTimeMillis(account.locked_until)) && catalystDateTimeMillis(account.locked_until) > Date.now()) {
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }
    const passwordMatches = account?.password_hash ? await verifyPassword(password, account.password_hash) : (await hashPassword(password), false);
    if (!account || !passwordMatches) {
      if (account) {
        const failedAttempts = Math.max(0, Number(account.failed_attempts) || 0) + 1;
        const lockedUntil = failedAttempts >= 5 ? catalystDateTime(new Date(Date.now() + 15 * 60 * 1000)) : '';
        try { await updateTable(req).updateRow({ ROWID: account.ROWID, failed_attempts: failedAttempts, locked_until: lockedUntil }); }
        catch (error) {
          console.error('[MTB-AUTH]', JSON.stringify({ event: 'failed_login_counter_update_failed', error_name: error?.name || 'Error', error_message: error?.message || String(error) }));
          throw new HttpError(503, 'LOGIN_STATE_UNAVAILABLE', 'Sign-in is temporarily unavailable. Please try again.');
        }
      }
      throw new HttpError(401, 'INVALID_CREDENTIALS', 'Email or password is incorrect.');
    }
    if (account.account_status === 'Pending') throw new HttpError(403, 'ACCOUNT_PENDING', 'Your account is waiting for approval. Contact MyTravelBox support.');
    if (account.account_status === 'Inactive') throw new HttpError(403, 'ACCOUNT_INACTIVE', 'Your account is inactive. Contact MyTravelBox support.');
    if (account.account_status !== 'Active' || !ROLES.includes(account.user_role)) throw new HttpError(403, 'ACCOUNT_NOT_ACTIVE', 'This account is not enabled for portal access.');
    let session;
    try { session = issueAppSession(account); }
    catch { throw new HttpError(503, 'AUTH_CONFIG_MISSING', 'Portal authentication is not configured.'); }
    const loggedInAt = catalystDateTime();
    try { await updateTable(req).updateRow({ ROWID: account.ROWID, last_login: loggedInAt, failed_attempts: 0, locked_until: '' }); }
    catch (error) { console.warn('[MTB-AUTH]', JSON.stringify({ event: 'last_login_update_failed', error_name: error?.name || 'Error', error_message: error?.message || String(error) })); }
    const role = account.user_role;
    res.json({ success: true, data: { token: session.token, expires_at: session.expiresAt, role, redirect: role === 'Parent' ? '/app' : role === 'Guide' ? '/guide' : '/admin', profile: publicProfile({ ...account, last_login: loggedInAt }) } });
  }));

  router.post('/auth/set-password', rateLimit({ windowMs: 60_000, max: 8 }), route(async (req, res) => {
    const parsed = setPasswordSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Use the valid setup link and a password with at least 12 characters.');
    const tokenHash = hashSetupToken(parsed.data.token);
    const accounts = await listAccounts(req);
    const account = accounts.find(row => safeEqualText(row.password_setup_token_hash, tokenHash));
    if (!account || !account.password_setup_expires_at || new Date(account.password_setup_expires_at).getTime() <= Date.now()) throw new HttpError(400, 'SETUP_TOKEN_INVALID', 'This password setup link is invalid or expired. Ask your administrator for a new link.');
    const passwordHash = await hashPassword(parsed.data.password);
    try {
      await updateTable(req).updateRow({ ROWID: account.ROWID, password_hash: passwordHash, password_setup_token_hash: '', password_setup_expires_at: '', password_changed_at: catalystDateTime(), session_version: Number(account.session_version || 0) + 1, failed_attempts: 0, locked_until: '' });
    } catch { throw new HttpError(503, 'PASSWORD_UPDATE_FAILED', 'Your password could not be saved. Please try again.'); }
    res.json({ success: true, data: { account_status: account.account_status, message: account.account_status === 'Active' ? 'Password set. You can now sign in.' : 'Password set. Your account still needs administrator approval.' } });
  }));

  router.post('/auth/forgot-password', rateLimit({ windowMs: 60_000, max: 4 }), route(async (req, res) => {
    const parsed = forgotSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Enter a valid email address.');
    const account = await accountByEmail(req, parsed.data.email);
    if (account?.account_status === 'Active') {
      // Delivery is deliberately disabled until a provider adapter is configured.
      console.info('[MTB-AUTH]', JSON.stringify({ event: 'password_reset_requested', delivery_configured: createEmailDelivery().configured }));
    }
    res.json({ success: true, data: { message: 'If this active account can receive reset links, instructions will be sent. If delivery is not configured, contact your administrator.' } });
  }));

  router.post('/auth/bootstrap-admin', rateLimit({ windowMs: 60_000, max: 3 }), route(async (req, res) => {
    const bootstrapSecret = process.env.MTB_AUTH_BOOTSTRAP_SECRET;
    if (!bootstrapSecret || !safeEqualText(portalTokenHeader(req), bootstrapSecret)) throw new HttpError(403, 'BOOTSTRAP_DENIED', 'Administrator bootstrap is not available.');
    const parsed = bootstrapSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Administrator name and email are required.');
    const existing = await listAccounts(req);
    if (existing.some(row => row.user_role === 'Super Admin')) throw new HttpError(409, 'BOOTSTRAP_COMPLETE', 'Administrator bootstrap has already been completed.');
    if (existing.some(row => String(row.email).toLowerCase() === parsed.data.email)) throw new HttpError(409, 'DUPLICATE_EMAIL', 'An account already uses this email address.');
    const token = createSetupToken();
    const row = { ...parsed.data, user_role: 'Super Admin', account_status: 'Active', password_hash: '', session_version: 0, failed_attempts: 0, locked_until: '', last_login: '', ...setupFields(token) };
    try { await updateTable(req).insertRow(row); }
    catch { throw new HttpError(503, 'ACCOUNT_CREATE_FAILED', 'The administrator account could not be created.'); }
    res.status(201).json({ success: true, data: { email: row.email, user_role: row.user_role, setup_token: token, setup_expires_at: row.password_setup_expires_at, delivery: 'manual_until_provider_configured' } });
  }));

  router.post('/create-user', requireAuth(), requireRole('Super Admin', 'Travel Manager'), rateLimit({ windowMs: 60_000, max: 10 }), route(async (req, res) => {
    const parsed = createUserSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'The account details are invalid.');
    if (req.auth.role === 'Travel Manager' && !['Parent', 'Guide'].includes(parsed.data.role)) throw new HttpError(403, 'FORBIDDEN', 'Travel Managers can create Parent and Guide accounts only.');
    if (parsed.data.role === 'Parent' && parsed.data.trip_ids?.length) throw new HttpError(400, 'VALIDATION_ERROR', 'Parent accounts use student_codes, not trip_ids.');
    if (parsed.data.role !== 'Parent' && parsed.data.student_codes?.length) throw new HttpError(400, 'VALIDATION_ERROR', 'Only Parent accounts can have student_codes.');
    const existing = await accountByEmail(req, parsed.data.email);
    if (existing) throw new HttpError(409, 'DUPLICATE_EMAIL', 'A portal account already uses this email address.');
    const studentCodes = [...new Set(parsed.data.student_codes || [])];
    const tripIds = [...new Set(parsed.data.trip_ids || [])].map(id => numericRowId(id, 'tripId'));
    let students = [];
    if (studentCodes.length) {
      students = await Promise.all(studentCodes.map(async code => (await selectAll(req.catalyst.zcql(), `SELECT * FROM students WHERE student_code = '${escapeSqlString(code)}'`, 'students'))[0]));
      if (students.some(student => !student)) throw new HttpError(400, 'STUDENT_NOT_FOUND', 'One or more student codes were not found.');
    }
    const trips = tripIds.length ? await selectAll(req.catalyst.zcql(), 'SELECT * FROM trips', 'trips') : [];
    if (tripIds.some(id => !trips.some(trip => String(trip.ROWID) === id))) throw new HttpError(400, 'TRIP_NOT_FOUND', 'One or more trips were not found.');
    if (req.auth.role === 'Travel Manager') {
      const assignedRows = await selectAll(req.catalyst.zcql(), `SELECT * FROM staff_trip_assignments WHERE staff_id = ${numericRowId(req.auth.profileId, 'staffId')}`, 'staff_trip_assignments');
      const assigned = new Set(assignedRows.map(row => String(row.trip_id)));
      if (parsed.data.role === 'Parent' && (!students.length || students.some(student => !assigned.has(String(student.trip_id))))) throw new HttpError(403, 'FORBIDDEN', 'Travel Managers can create parents only for students in assigned trips.');
      if (parsed.data.role === 'Guide' && (!tripIds.length || tripIds.some(id => !assigned.has(id)))) throw new HttpError(403, 'FORBIDDEN', 'Travel Managers can assign Guides only to their assigned trips.');
    }
    try { await selectAll(req.catalyst.zcql(), 'SELECT ROWID FROM audit_log', 'audit_log'); }
    catch { throw new HttpError(503, 'AUDIT_LOG_NOT_CONFIGURED', 'Audited changes are unavailable because audit_log is not configured. No changes were made.'); }
    const token = createSetupToken();
    const row = { full_name: parsed.data.full_name, email: parsed.data.email, user_role: parsed.data.role, account_status: parsed.data.account_status, password_hash: '', session_version: 0, failed_attempts: 0, locked_until: '', last_login: '', ...setupFields(token) };
    let inserted;
    try { inserted = await updateTable(req).insertRow(row); }
    catch { throw new HttpError(503, 'ACCOUNT_CREATE_FAILED', 'The portal account could not be created.'); }
    const accountId = numericRowId(inserted?.ROWID, 'accountId');
    try {
      if (row.user_role === 'Parent') {
        const parentRow = await req.catalyst.datastore().table('parents').insertRow({ user_id: String(accountId), display_name: row.full_name, email: row.email, ...(parsed.data.phone ? { phone: parsed.data.phone } : {}) });
        for (const student of students) await req.catalyst.datastore().table('parent_student_links').insertRow({ parent_id: numericRowId(parentRow?.ROWID, 'parentId'), student_id: numericRowId(student.ROWID, 'studentId'), relation: 'Parent', is_primary: false });
      } else {
        for (const tripId of tripIds) await req.catalyst.datastore().table('staff_trip_assignments').insertRow({ staff_id: accountId, trip_id: tripId });
      }
      await writeAuditEvent(req, { action: 'user.create', entityType: 'portal_user', entityId: accountId, after: { full_name: row.full_name, email: row.email, role: row.user_role, account_status: row.account_status, student_codes: studentCodes, trip_ids: tripIds } });
    } catch (error) {
      console.error('[MTB-AUTH]', JSON.stringify({ event: 'user_relationship_creation_failed', account_id: accountId, error_name: error?.name || 'Error', error_message: error?.message || String(error) }));
      throw new HttpError(503, 'USER_RELATIONSHIP_CREATE_FAILED', 'The account relationships could not be saved. Contact a Super Admin before retrying.');
    }
    res.status(201).json({ success: true, data: { ...publicProfile({ ...row, ROWID: inserted?.ROWID }, true), setup_token: token, setup_expires_at: row.password_setup_expires_at, delivery: 'manual_until_provider_configured' } });
  }));

  // Catalyst user linking has been retired; custom accounts are provisioned in Portal_Credentials.
  router.post('/link-user', (_req, _res, next) => next(new HttpError(410, 'CATALYST_LINKING_REMOVED', 'Catalyst User Management is not used. Create or migrate an app-managed portal account instead.')));

  router.get('/check-role', requireAuth(), route(async (req, res) => {
    const role = req.auth.role;
    res.json({ success: true, data: { role, account_status: 'Active', allowed: true, redirect: role === 'Parent' ? '/app' : role === 'Guide' ? '/guide' : '/admin' } });
  }));

  router.get('/user-profile', requireAuth(), (req, res) => res.json({ success: true, data: publicProfile(req.auth.account) }));

  router.patch('/user-profile', requireAuth(), route(async (req, res) => {
    const parsed = profileSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'Only a valid full_name can be updated.');
    try { await updateTable(req).updateRow({ ROWID: req.auth.userId, full_name: parsed.data.full_name }); }
    catch { throw new HttpError(503, 'PROFILE_UPDATE_FAILED', 'Could not update your portal profile.'); }
    res.json({ success: true, data: publicProfile({ ...req.auth.account, full_name: parsed.data.full_name }) });
  }));

  router.post('/auth/logout', requireAuth(), route(async (req, res) => {
    try { await updateTable(req).updateRow({ ROWID: req.auth.userId, session_version: Number(req.auth.account.session_version || 0) + 1 }); }
    catch { throw new HttpError(503, 'LOGOUT_FAILED', 'Your portal session could not be closed.'); }
    res.json({ success: true, data: { signed_out: true } });
  }));

  router.post('/users/:id/status', requireAuth(), requireRole('Super Admin', 'Travel Manager'), rateLimit({ windowMs: 60_000, max: 20 }), route(async (req, res) => {
    const id = numericRowId(req.params.id, 'userId');
    const parsed = statusSchema.safeParse(req.body);
    if (!parsed.success) throw new HttpError(400, 'VALIDATION_ERROR', 'account_status must be Active, Inactive, or Pending.');
    if (id === String(req.auth.userId) && parsed.data.account_status !== 'Active') throw new HttpError(403, 'SELF_DEACTIVATION_DENIED', 'You cannot deactivate your own account.');
    const account = await accountById(req, id);
    if (!account) throw new HttpError(404, 'USER_NOT_FOUND', 'Portal account was not found.');
    if (req.auth.role === 'Travel Manager') {
      if (!['Parent', 'Guide'].includes(account.user_role)) throw new HttpError(403, 'FORBIDDEN', 'Travel Managers can manage Parent and Guide accounts only.');
      const assigned = new Set((await selectAll(req.catalyst.zcql(), `SELECT * FROM staff_trip_assignments WHERE staff_id = ${numericRowId(req.auth.profileId, 'staffId')}`, 'staff_trip_assignments')).map(row => String(row.trip_id)));
      if (account.user_role === 'Parent') {
        const parents = await selectAll(req.catalyst.zcql(), `SELECT * FROM parents WHERE user_id = '${escapeSqlString(id)}'`, 'parents');
        const links = parents[0] ? await selectAll(req.catalyst.zcql(), `SELECT * FROM parent_student_links WHERE parent_id = ${numericRowId(parents[0].ROWID, 'parentId')}`, 'parent_student_links') : [];
        const students = await selectAll(req.catalyst.zcql(), 'SELECT * FROM students', 'students');
        if (!links.some(link => students.some(student => String(student.ROWID) === String(link.student_id) && assigned.has(String(student.trip_id))))) throw new HttpError(403, 'FORBIDDEN', 'You cannot manage this account.');
      } else {
        const links = await selectAll(req.catalyst.zcql(), `SELECT * FROM staff_trip_assignments WHERE staff_id = ${id}`, 'staff_trip_assignments');
        if (!links.some(link => assigned.has(String(link.trip_id)))) throw new HttpError(403, 'FORBIDDEN', 'You cannot manage this account.');
      }
    }
    if (account.user_role === 'Super Admin' && account.account_status === 'Active' && parsed.data.account_status !== 'Active') {
      const admins = (await listAccounts(req)).filter(row => row.user_role === 'Super Admin' && row.account_status === 'Active');
      if (admins.length <= 1) throw new HttpError(409, 'LAST_ACTIVE_SUPER_ADMIN', 'The last active Super Admin cannot be deactivated.');
    }
    try { await selectAll(req.catalyst.zcql(), 'SELECT ROWID FROM audit_log', 'audit_log'); }
    catch { throw new HttpError(503, 'AUDIT_LOG_NOT_CONFIGURED', 'Audited changes are unavailable because audit_log is not configured. No changes were made.'); }
    try { await updateTable(req).updateRow({ ROWID: account.ROWID, account_status: parsed.data.account_status, session_version: Number(account.session_version || 0) + 1 }); }
    catch { throw new HttpError(503, 'STATUS_UPDATE_FAILED', 'Could not update portal account status.'); }
    await writeAuditEvent(req, { action: 'user.status.update', entityType: 'portal_user', entityId: id, before: { account_status: account.account_status }, after: { account_status: parsed.data.account_status } });
    res.json({ success: true, data: publicProfile({ ...account, account_status: parsed.data.account_status }, true) });
  }));

  router.post('/users/:id/reset', requireAuth(), requireRole('Super Admin', 'Travel Manager'), rateLimit({ windowMs: 60_000, max: 10 }), route(async (req, res) => {
    const id = numericRowId(req.params.id, 'userId');
    const account = await accountById(req, id);
    if (!account) throw new HttpError(404, 'USER_NOT_FOUND', 'Portal account was not found.');
    if (req.auth.role === 'Travel Manager') {
      if (!['Parent', 'Guide'].includes(account.user_role)) throw new HttpError(403, 'FORBIDDEN', 'Travel Managers can manage Parent and Guide accounts only.');
      // Reuse the admin user endpoint's assignment based visibility checks via its data relationships.
      const assigned = new Set((await selectAll(req.catalyst.zcql(), `SELECT * FROM staff_trip_assignments WHERE staff_id = ${numericRowId(req.auth.profileId, 'staffId')}`, 'staff_trip_assignments')).map(row => String(row.trip_id)));
      if (account.user_role === 'Parent') {
        const parents = await selectAll(req.catalyst.zcql(), `SELECT * FROM parents WHERE user_id = '${escapeSqlString(id)}'`, 'parents');
        const links = parents[0] ? await selectAll(req.catalyst.zcql(), `SELECT * FROM parent_student_links WHERE parent_id = ${numericRowId(parents[0].ROWID, 'parentId')}`, 'parent_student_links') : [];
        const students = await selectAll(req.catalyst.zcql(), 'SELECT * FROM students', 'students');
        if (!links.some(link => students.some(student => String(student.ROWID) === String(link.student_id) && assigned.has(String(student.trip_id))))) throw new HttpError(403, 'FORBIDDEN', 'You cannot manage this account.');
      } else {
        const links = await selectAll(req.catalyst.zcql(), `SELECT * FROM staff_trip_assignments WHERE staff_id = ${id}`, 'staff_trip_assignments');
        if (!links.some(link => assigned.has(String(link.trip_id)))) throw new HttpError(403, 'FORBIDDEN', 'You cannot manage this account.');
      }
    }
    try { await selectAll(req.catalyst.zcql(), 'SELECT ROWID FROM audit_log', 'audit_log'); }
    catch { throw new HttpError(503, 'AUDIT_LOG_NOT_CONFIGURED', 'Audited changes are unavailable because audit_log is not configured. No changes were made.'); }
    const token = createSetupToken();
    const fields = setupFields(token);
    try { await updateTable(req).updateRow({ ROWID: account.ROWID, ...fields, session_version: Number(account.session_version || 0) + 1 }); }
    catch { throw new HttpError(503, 'PASSWORD_RESET_FAILED', 'Could not create a password reset link.'); }
    await writeAuditEvent(req, { action: 'user.password.reset', entityType: 'portal_user', entityId: id, after: { setup_link_issued: true } });
    res.json({ success: true, data: { id: String(account.ROWID), email: account.email, setup_token: token, setup_expires_at: fields.password_setup_expires_at, delivery: 'manual_until_provider_configured' } });
  }));

  router.use(apiError);
  return router;
}

module.exports = { createPortalAuthRouter, apiError, publicProfile, catalystDateTime, setupFields, requireSuperAdmin, ROLES };

