'use strict';

const { ROLES, can } = require('./permissions');
const { getPostingWindow } = require('../guide/trip-phase');
const credentials = require('./credentials');
const { verifyAppSession } = require('./app-session');

class HttpError extends Error {
  constructor(status, code, message) { super(message); this.status = status; this.code = code; }
}

function escapeSqlString(value) { return String(value).replace(/'/g, "''"); }
function numericRowId(value, field = 'id') {
  const text = String(value ?? '');
  if (!/^\d{1,20}$/.test(text)) throw new HttpError(400, 'INVALID_ID', `${field} must be a Data Store ROWID.`);
  return text;
}
function oneRow(rows, tableName) { return rows?.[0]?.[tableName] ?? rows?.[0] ?? null; }

async function appPrincipal(req) {
  if (!req.catalyst) throw new HttpError(503, 'DATA_STORE_UNAVAILABLE', 'Account verification is temporarily unavailable.');
  const token = req.get?.('x-portal-session') || req.headers?.['x-portal-session'];
  let claims;
  try { claims = verifyAppSession(token); }
  catch (error) {
    if (error?.code === 'AUTH_CONFIG_MISSING') throw new HttpError(503, 'AUTH_CONFIG_MISSING', 'Portal authentication is not configured.');
    throw error;
  }
  if (!claims) throw new HttpError(401, 'AUTH_REQUIRED', 'A valid portal session is required.');
  let account;
  try { account = await credentials.getByRowId(req.catalyst.zcql(), claims.userId); }
  catch (error) {
    console.error('[MTB-AUTH]', JSON.stringify({ event: 'account_session_lookup_failed', error_name: error?.name || 'Error', error_code: error?.code || null, error_message: error?.message || String(error) }));
    throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Could not verify your portal account.');
  }
  if (!account || Number(account.session_version || 0) !== claims.sessionVersion) throw new HttpError(401, 'AUTH_REQUIRED', 'This portal session has expired. Sign in again.');
  if (account.account_status === 'Pending') throw new HttpError(403, 'ACCOUNT_PENDING', 'Your account is waiting for approval. Contact MyTravelBox support.');
  if (account.account_status === 'Inactive') throw new HttpError(403, 'ACCOUNT_INACTIVE', 'Your account is inactive. Contact MyTravelBox support.');
  if (account.account_status !== 'Active' || !ROLES.includes(account.user_role)) throw new HttpError(403, 'ACCOUNT_NOT_ACTIVE', 'This account is not enabled for portal access.');

  let profileId = String(account.ROWID);
  if (account.user_role === 'Parent') {
    try {
      const parentRows = await req.catalyst.zcql().executeZCQLQuery(`SELECT * FROM parents WHERE user_id = '${escapeSqlString(account.ROWID)}' LIMIT 1`);
      const parent = oneRow(parentRows, 'parents');
      if (!parent) throw new HttpError(403, 'PARENT_PROFILE_NOT_FOUND', 'Your account is not linked to a parent profile. Contact MyTravelBox support.');
      profileId = numericRowId(parent.ROWID, 'parent profile ID');
    } catch (error) {
      if (error instanceof HttpError) throw error;
      console.error('[MTB-AUTH]', JSON.stringify({ event: 'parent_profile_lookup_failed', error_name: error?.name || 'Error', error_code: error?.code || null, error_message: error?.message || String(error) }));
      throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Could not verify your parent profile.');
    }
  }
  return { userId: String(account.ROWID), role: account.user_role, profileId, account };
}

function requireAuth(resolver = appPrincipal) {
  return async function authenticate(req, _res, next) {
    try { req.auth = req.auth || await resolver(req); return next(); }
    catch (error) { return next(error); }
  };
}

function requireRole(...roles) {
  return function roleGuard(req, _res, next) {
    if (!req.auth) return next(new HttpError(401, 'AUTH_REQUIRED', 'A valid portal session is required.'));
    if (!roles.includes(req.auth.role)) return next(new HttpError(403, 'FORBIDDEN', 'You do not have access to this area.'));
    next();
  };
}

function requirePermission(action, resource) {
  return function permissionGuard(req, _res, next) {
    if (!req.auth) return next(new HttpError(401, 'AUTH_REQUIRED', 'A valid portal session is required.'));
    if (!can(req.auth.role, action, resource)) return next(new HttpError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
    next();
  };
}

function requireTripScope({ param = 'tripId', queryAssignment } = {}) {
  return async function tripScope(req, _res, next) {
    try {
      if (!req.auth) throw new HttpError(401, 'AUTH_REQUIRED', 'A valid portal session is required.');
      if (req.auth.role !== 'Travel Manager' || queryAssignment) return next();
      const tripId = numericRowId(req.params[param], param);
      const staffId = numericRowId(req.auth.profileId, 'staff profile ID');
      const rows = await req.catalyst.zcql().executeZCQLQuery(`SELECT ROWID FROM staff_trip_assignments WHERE staff_id = ${staffId} AND trip_id = ${tripId} LIMIT 1`);
      if (!rows?.length) throw new HttpError(403, 'TRIP_SCOPE_DENIED', 'This trip is not assigned to your account.');
      return next();
    } catch (error) { return next(error); }
  };
}

function requireParentLink({ param = 'studentId', queryStudent } = {}) {
  return async function parentLinkGuard(req, _res, next) {
    try {
      if (!req.auth) throw new HttpError(401, 'AUTH_REQUIRED', 'A valid portal session is required.');
      if (req.auth.role !== 'Parent') return next();
      const studentCode = String(req.params[param] ?? '');
      if (!/^[a-zA-Z0-9-]{1,40}$/.test(studentCode)) throw new HttpError(400, 'INVALID_STUDENT', 'Student ID is invalid.');
      const zcql = req.catalyst.zcql();
      const studentRows = await zcql.executeZCQLQuery(`SELECT ROWID FROM students WHERE student_code = '${escapeSqlString(studentCode)}' LIMIT 1`);
      const studentId = studentRows?.[0]?.students?.ROWID;
      if (!studentId) throw new HttpError(404, 'STUDENT_NOT_FOUND', 'Student was not found.');
      const parentId = numericRowId(req.auth.profileId, 'parent profile ID');
      const rowId = numericRowId(studentId, 'student profile ID');
      const links = await zcql.executeZCQLQuery(`SELECT ROWID FROM parent_student_links WHERE parent_id = ${parentId} AND student_id = ${rowId} LIMIT 1`);
      if (!links?.length) throw new HttpError(403, 'PARENT_LINK_REQUIRED', 'This student is not linked to your parent account.');
      req.authorizedStudentRowId = rowId;
      return next();
    } catch (error) { return next(error); }
  };
}

function requireGuideTripScope({ tripSource, now = () => new Date(), param = 'tripId', preDepartureHours = Number(process.env.GUIDE_POSTING_PRE_DEPARTURE_HOURS || 24), postReturnHours = Number(process.env.GUIDE_POSTING_POST_RETURN_HOURS || 48) } = {}) {
  return async function guideTripScope(req, _res, next) {
    try {
      if (!req.auth) throw new HttpError(401, 'AUTH_REQUIRED', 'A valid portal session is required.');
      if (req.auth.role !== 'Guide') throw new HttpError(403, 'FORBIDDEN', 'Guide access is required.');
      const tripId = String(req.params[param] || '');
      if (!tripId || tripId.length > 80) throw new HttpError(400, 'INVALID_TRIP', 'Trip ID is invalid.');
      if (!await tripSource.isAssigned(req.auth.userId, tripId)) throw new HttpError(403, 'TRIP_SCOPE_DENIED', 'This trip is not assigned to your guide account.');
      const trip = await tripSource.getTrip(tripId);
      if (!trip) throw new HttpError(404, 'TRIP_NOT_FOUND', 'Trip was not found.');
      if (getPostingWindow(trip, now(), preDepartureHours, postReturnHours) !== 'open') throw new HttpError(403, 'TRIP_WINDOW_CLOSED', 'Guide access is available from 24 hours before departure until 48 hours after return, using the trip dates in Asia/Kolkata.');
      req.guideTrip = trip;
      return next();
    } catch (error) { return next(error); }
  };
}

function errorHandler(error, _req, res, _next) {
  const status = Number(error.status) || 500;
  const record = { event: 'guard_error', reason: error.code || 'INTERNAL_ERROR', status };
  if (status >= 500) console.error('[MTB-AUTH]', JSON.stringify(record));
  else if (status >= 400) console.warn('[MTB-AUTH]', JSON.stringify(record));
  res.status(status).json({ error: { code: error.code || 'INTERNAL_ERROR', message: status >= 500 ? (error.status ? error.message : 'Something went wrong.') : error.message } });
}

module.exports = { HttpError, appPrincipal, catalystPrincipal: appPrincipal, requireAuth, requireRole, requirePermission, requireTripScope, requireParentLink, requireGuideTripScope, errorHandler, escapeSqlString, numericRowId, oneRow };
