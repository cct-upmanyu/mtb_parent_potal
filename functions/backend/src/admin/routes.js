'use strict';

const express = require('express');
const { z } = require('zod');
const { requireAuth, requirePermission, requireRole, requireTripScope, HttpError, numericRowId } = require('../auth/middleware');
const { writeAuditEvent } = require('../audit/write');
const studentsRepo = require('../data/students');
const tripsRepo = require('../data/trips');
const paymentsRepo = require('../data/payments');
const documentsRepo = require('../data/documents');
const parentsRepo = require('../data/parents');
const { selectAll, escapeSqlString } = require('../data/query');
const credentials = require('../auth/credentials');

const exportSchema = z.object({ format: z.enum(['csv']).default('csv'), filters: z.object({ action: z.string().max(80).optional(), actor: z.string().max(80).optional() }).default({}) }).strict();
const revealSchema = z.object({ fields: z.array(z.enum(['email', 'phone'])).min(1).max(2) }).strict();
const documentReviewSchema = z.object({ decision: z.enum(['approve', 'reject']), reason: z.string().trim().max(1000).optional() }).strict();
const reconcileSchema = z.object({ reconciled: z.enum(['Matched', 'Mismatch']) }).strict();
const userSearchSchema = z.object({ search: z.string().trim().max(100).optional(), role: z.enum(['Parent', 'Guide', 'Super Admin', 'Travel Manager', 'Accounts', 'Visa Officer']).optional(), status: z.enum(['Pending', 'Active', 'Inactive']).optional() }).strict();
const userLinksSchema = z.object({ action: z.enum(['add', 'remove']), student_codes: z.array(z.string().trim().min(1).max(40)).min(1).max(100) }).strict();
const userTripsSchema = z.object({ action: z.enum(['add', 'remove']), trip_ids: z.array(z.string().regex(/^\d{1,20}$/)).min(1).max(100) }).strict();

function catalystDateTime(date = new Date()) {
  const pad = (value, size = 2) => String(value).padStart(size, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}:${pad(date.getMilliseconds(), 3)}`;
}

async function ensureAuditLog(req) {
  try { await selectAll(req.catalyst.zcql(), 'SELECT ROWID FROM audit_log', 'audit_log'); }
  catch { throw new HttpError(503, 'AUDIT_LOG_NOT_CONFIGURED', 'Audited changes are unavailable because audit_log is not configured. No changes were made.'); }
}

function maskPhone(value) {
  const raw = String(value || '');
  const digits = raw.replace(/\D/g, '');
  if (digits.length < 4) return '—';
  const lastTen = digits.slice(-10);
  return digits.length >= 12 ? `+${digits.slice(0, digits.length - 10)} ${lastTen.slice(0, 2)}••••${lastTen.slice(-4)}` : `••••${digits.slice(-4)}`;
}
function dateOnly(value) {
  if (!value) return '';
  const text = String(value);
  if (/^\d{10,13}$/.test(text)) return new Date(Number(text)).toISOString().slice(0, 10);
  return text.slice(0, 10);
}

function createAdminRouter() {
  const router = express.Router();
  router.use(requireAuth());

  router.get('/me', (req, res) => res.json({ userId: req.auth.userId, role: req.auth.role, profileId: req.auth.profileId, assignedTripIds: req.auth.staff?.assignedTripIds || [] }));

  async function assignedTripRows(req) {
    if (req.auth.role !== 'Travel Manager') return null;
    const staffId = numericRowId(req.auth.profileId, 'staff profile ID');
    try {
      const rows = await selectAll(req.catalyst.zcql(), `SELECT * FROM staff_trip_assignments WHERE staff_id = ${staffId}`, 'staff_trip_assignments');
      return new Set(rows.map(row => String(row.trip_id)));
    } catch {
      throw new HttpError(503, 'TRIP_ASSIGNMENTS_NOT_CONFIGURED', 'Travel Manager trip assignments are not configured.');
    }
  }

  async function allRows(req, table, where = '') {
    return selectAll(req.catalyst.zcql(), `SELECT * FROM ${table}${where}`, table);
  }
  async function targetAccount(req, id) {
    const safeId = numericRowId(id, 'userId');
    return credentials.getByRowId(req.catalyst.zcql(), safeId);
  }
  async function requireManagedAccount(req, account) {
    if (!account) throw new HttpError(404, 'USER_NOT_FOUND', 'Portal account was not found.');
    if (req.auth.role === 'Super Admin') return;
    if (req.auth.role !== 'Travel Manager' || !['Parent', 'Guide'].includes(account.user_role)) throw new HttpError(403, 'FORBIDDEN', 'You cannot manage this account.');
    const assigned = await assignedTripRows(req);
    if (account.user_role === 'Parent') {
      const parents = await allRows(req, 'parents', ` WHERE user_id = '${escapeSqlString(String(account.ROWID))}'`);
      if (!parents.length) throw new HttpError(403, 'FORBIDDEN', 'You cannot manage this account.');
      const links = await allRows(req, 'parent_student_links', ` WHERE parent_id = ${numericRowId(parents[0].ROWID, 'parentId')}`);
      const students = await allRows(req, 'students');
      if (!links.some(link => students.some(student => String(student.ROWID) === String(link.student_id) && assigned.has(String(student.trip_id))))) throw new HttpError(403, 'FORBIDDEN', 'You cannot manage this account.');
    } else {
      const links = await allRows(req, 'staff_trip_assignments', ` WHERE staff_id = ${numericRowId(account.ROWID, 'staffId')}`);
      if (!links.some(link => assigned.has(String(link.trip_id)))) throw new HttpError(403, 'FORBIDDEN', 'You cannot manage this account.');
    }
  }

  router.get('/users', requireRole('Super Admin', 'Travel Manager'), async (req, res, next) => {
    try {
      const filters = userSearchSchema.parse({ search: req.query.search, role: req.query.role, status: req.query.status });
      const [accounts, parents, parentLinks, staffLinks, students, trips] = await Promise.all([
        credentials.listAll(req.catalyst.zcql()), allRows(req, 'parents'), allRows(req, 'parent_student_links'), allRows(req, 'staff_trip_assignments'), allRows(req, 'students'), allRows(req, 'trips'),
      ]);
      const assignments = await assignedTripRows(req);
      const parentByUser = new Map(parents.map(row => [String(row.user_id), row]));
      const filtered = accounts.filter(account => {
        if (filters.role && account.user_role !== filters.role) return false;
        if (filters.status && account.account_status !== filters.status) return false;
        if (assignments && ['Parent', 'Guide'].includes(account.user_role)) {
          if (account.user_role === 'Parent') {
            const parent = parentByUser.get(String(account.ROWID));
            const linkedIds = parentLinks.filter(link => String(link.parent_id) === String(parent?.ROWID)).map(link => String(link.student_id));
            if (!students.some(student => linkedIds.includes(String(student.ROWID)) && assignments.has(String(student.trip_id)))) return false;
          } else if (!staffLinks.some(link => String(link.staff_id) === String(account.ROWID) && assignments.has(String(link.trip_id)))) return false;
        } else if (assignments && account.user_role !== 'Parent' && account.user_role !== 'Guide') return false;
        const query = filters.search?.toLowerCase();
        return !query || `${account.full_name || ''} ${account.email || ''} ${account.user_role || ''}`.toLowerCase().includes(query);
      });
      const users = filtered.map(account => {
        const parent = parentByUser.get(String(account.ROWID));
        const linkedStudentIds = parentLinks.filter(link => String(link.parent_id) === String(parent?.ROWID)).map(link => String(link.student_id));
        const studentCodes = students.filter(student => linkedStudentIds.includes(String(student.ROWID))).map(student => String(student.student_code));
        const tripIds = staffLinks.filter(link => String(link.staff_id) === String(account.ROWID)).map(link => String(link.trip_id));
        return { id: String(account.ROWID), full_name: String(account.full_name || ''), email: String(account.email || ''), phone: String(parent?.phone || ''), role: String(account.user_role || ''), account_status: String(account.account_status || ''), last_login: account.last_login || null, student_codes: studentCodes, trip_ids: tripIds };
      });
      const visibleTripIds = assignments || new Set(trips.map(row => String(row.ROWID)));
      res.json({ users, students: students.filter(row => !assignments || assignments.has(String(row.trip_id))).map(row => ({ id: String(row.ROWID), code: String(row.student_code), name: String(row.name || ''), trip_id: String(row.trip_id) })), trips: trips.filter(row => visibleTripIds.has(String(row.ROWID))).map(row => ({ id: String(row.ROWID), title: String(row.title || ''), destination: String(row.destination || '') })) });
    } catch (error) { next(error instanceof z.ZodError ? new HttpError(400, 'VALIDATION_ERROR', 'User filters are invalid.') : error); }
  });

  router.post('/users/:id/links', requireRole('Super Admin', 'Travel Manager'), async (req, res, next) => {
    try {
      const id = numericRowId(req.params.id, 'userId');
      const input = userLinksSchema.parse(req.body || {});
      const account = await targetAccount(req, id);
      if (!account || account.user_role !== 'Parent') throw new HttpError(404, 'PARENT_NOT_FOUND', 'Parent account was not found.');
      await requireManagedAccount(req, account);
      const parents = await allRows(req, 'parents', ` WHERE user_id = '${escapeSqlString(String(account.ROWID))}'`);
      if (!parents[0]) throw new HttpError(404, 'PARENT_NOT_FOUND', 'Parent profile was not found.');
      const parentId = numericRowId(parents[0].ROWID, 'parentId');
      const students = await Promise.all(input.student_codes.map(async code => (await allRows(req, 'students', ` WHERE student_code = '${escapeSqlString(code)}'`))[0]));
      if (students.some(student => !student)) throw new HttpError(400, 'STUDENT_NOT_FOUND', 'One or more student codes were not found.');
      const assigned = await assignedTripRows(req);
      if (assigned && students.some(student => !assigned.has(String(student.trip_id)))) throw new HttpError(403, 'FORBIDDEN', 'You can only link students from your assigned trips.');
      const links = await allRows(req, 'parent_student_links', ` WHERE parent_id = ${parentId}`);
      await ensureAuditLog(req);
      const table = req.catalyst.datastore().table('parent_student_links');
      let changed = 0;
      for (const student of students) {
        const existing = links.find(link => String(link.student_id) === String(student.ROWID));
        if (input.action === 'add' && !existing) { await table.insertRow({ parent_id: parentId, student_id: numericRowId(student.ROWID, 'studentId'), relation: 'Parent', is_primary: false }); changed++; }
        if (input.action === 'remove' && existing) { await table.deleteRow(numericRowId(existing.ROWID, 'linkId')); changed++; }
      }
      await writeAuditEvent(req, { action: `user.student_link.${input.action}`, entityType: 'portal_user', entityId: id, after: { student_codes: input.student_codes, changed } });
      res.json({ success: true, data: { changed } });
    } catch (error) { next(error instanceof z.ZodError ? new HttpError(400, 'VALIDATION_ERROR', 'Student link input is invalid.') : error); }
  });

  router.post('/users/:id/trips', requireRole('Super Admin', 'Travel Manager'), async (req, res, next) => {
    try {
      const id = numericRowId(req.params.id, 'userId');
      const input = userTripsSchema.parse(req.body || {});
      const account = await targetAccount(req, id);
      if (!account || account.user_role === 'Parent') throw new HttpError(404, 'STAFF_USER_NOT_FOUND', 'Guide or staff account was not found.');
      await requireManagedAccount(req, account);
      const tripIds = [...new Set(input.trip_ids.map(tripId => numericRowId(tripId, 'tripId')))];
      const trips = await allRows(req, 'trips');
      if (tripIds.some(tripId => !trips.some(trip => String(trip.ROWID) === tripId))) throw new HttpError(400, 'TRIP_NOT_FOUND', 'One or more trips were not found.');
      const scopedTrips = await assignedTripRows(req);
      if (req.auth.role === 'Travel Manager' && (account.user_role !== 'Guide' || tripIds.some(tripId => !scopedTrips.has(tripId)))) throw new HttpError(403, 'FORBIDDEN', 'You can only assign Guides to your assigned trips.');
      const assignments = await allRows(req, 'staff_trip_assignments', ` WHERE staff_id = ${numericRowId(account.ROWID, 'staffId')}`);
      await ensureAuditLog(req);
      const table = req.catalyst.datastore().table('staff_trip_assignments');
      let changed = 0;
      for (const tripId of tripIds) {
        const existing = assignments.find(row => String(row.trip_id) === tripId);
        if (input.action === 'add' && !existing) { await table.insertRow({ staff_id: numericRowId(account.ROWID, 'staffId'), trip_id: tripId }); changed++; }
        if (input.action === 'remove' && existing) { await table.deleteRow(numericRowId(existing.ROWID, 'assignmentId')); changed++; }
      }
      await writeAuditEvent(req, { action: `user.trip_assignment.${input.action}`, entityType: 'portal_user', entityId: id, after: { trip_ids: tripIds, changed } });
      res.json({ success: true, data: { changed } });
    } catch (error) { next(error instanceof z.ZodError ? new HttpError(400, 'VALIDATION_ERROR', 'Trip assignment input is invalid.') : error); }
  });

  router.get('/students', requirePermission('read', 'students'), async (req, res, next) => {
    try {
      const zcql = req.catalyst.zcql();
      const [students, tripRows, documentTypes, documentRows, installmentRows] = await Promise.all([
        studentsRepo.listAll(zcql), tripsRepo.listAll(zcql), documentsRepo.listTypes(zcql), documentsRepo.listAll(zcql), paymentsRepo.listAllInstallments(zcql),
      ]);
      const assignments = await assignedTripRows(req);
      const tripsById = new Map(tripRows.map(row => [String(row.ROWID), row]));
      const docsByStudent = new Map();
      for (const row of documentRows) docsByStudent.set(String(row.student_id), [...(docsByStudent.get(String(row.student_id)) || []), row]);
      const installmentsByStudent = new Map();
      for (const row of installmentRows) installmentsByStudent.set(String(row.student_id), [...(installmentsByStudent.get(String(row.student_id)) || []), row]);
      const items = [];
      for (const student of students) {
        const trip = tripsById.get(String(student.trip_id));
        if (!trip || (assignments && !assignments.has(String(trip.ROWID)))) continue;
        const school = await tripsRepo.getSchool(zcql, trip.school_id);
        const links = await selectAll(zcql, `SELECT * FROM parent_student_links WHERE student_id = ${numericRowId(student.ROWID, 'studentId')}`, 'parent_student_links');
        const parent = links[0] ? await parentsRepo.getByRowId(zcql, links[0].parent_id) : null;
        const docRows = docsByStudent.get(String(student.ROWID)) || [];
        const approvedDocs = docRows.filter(row => row.status === 'Approved').length;
        const docTotal = Math.max(documentTypes.length, docRows.length);
        const paymentRows = installmentsByStudent.get(String(student.ROWID)) || [];
        const outstanding = paymentRows.filter(row => !['Paid', 'Waived'].includes(String(row.status)));
        const paymentStatus = !paymentRows.length ? 'Not started' : outstanding.some(row => row.status === 'Overdue' || row.status === 'Due') ? 'Overdue' : outstanding.length ? 'Not started' : 'Paid';
        const flags = [];
        if (student.registration_status !== 'Completed') flags.push('Registration incomplete');
        if (docRows.some(row => ['Rejected', 'Re-upload required'].includes(row.status))) flags.push('Re-upload needed');
        items.push({
          id: String(student.student_code), name: String(student.name || ''), initials: String(student.initials || ''), className: String(student.class_name || ''),
          school: String(school?.name || ''), trip: String(trip.title || ''), tripId: String(trip.ROWID),
          parent: parent ? `${String(parent.display_name || 'Parent')} · ${maskPhone(parent.phone)}` : '—', payment: paymentStatus,
          documents: `${approvedDocs} / ${docTotal}`, visa: 'Not configured', readiness: Number(student.readiness_pct || 0), flags,
          updated: dateOnly(student.MODIFIEDTIME || student.CREATEDTIME),
        });
      }
      res.json(items);
    } catch (error) { next(error); }
  });

  router.get('/payments', requirePermission('read', 'payments'), async (req, res, next) => {
    try {
      const zcql = req.catalyst.zcql();
      const [students, tripRows, installments, payments] = await Promise.all([studentsRepo.listAll(zcql), tripsRepo.listAll(zcql), paymentsRepo.listAllInstallments(zcql), paymentsRepo.listAllPayments(zcql)]);
      const assignments = await assignedTripRows(req);
      const studentsById = new Map(students.map(row => [String(row.ROWID), row]));
      const tripsById = new Map(tripRows.map(row => [String(row.ROWID), row]));
      const paymentsByInstallment = new Map();
      for (const row of payments) paymentsByInstallment.set(String(row.student_installment_id), row);
      const items = [];
      for (const installment of installments) {
        const student = studentsById.get(String(installment.student_id));
        const trip = student && tripsById.get(String(student.trip_id));
        if (!student || !trip || (assignments && !assignments.has(String(trip.ROWID)))) continue;
        const payment = paymentsByInstallment.get(String(installment.ROWID));
        items.push({
          id: String(payment?.payment_ref || `INSTALLMENT-${student.student_code}-${installment.seq || '1'}`),
          student: String(student.name || ''), trip: String(trip.title || ''),
          amount: Number(payment?.amount_paise ?? installment.amount_paise ?? 0) / 100,
          mode: String(payment?.mode || '—'), status: String(payment?.status || installment.status || 'Upcoming'),
          date: String(payment?.paid_at || installment.due_date || '').slice(0, 10), gatewayId: String(payment?.gateway_payment_id || '—'),
          reconciled: String(payment?.reconciled || '—'),
        });
      }
      res.json(items);
    } catch (error) { next(error); }
  });

  router.get('/documents', requirePermission('read', 'documents'), async (req, res, next) => {
    try {
      const zcql = req.catalyst.zcql();
      const [students, tripRows, types, submitted] = await Promise.all([studentsRepo.listAll(zcql), tripsRepo.listAll(zcql), documentsRepo.listTypes(zcql), documentsRepo.listAll(zcql)]);
      const assignments = await assignedTripRows(req);
      const studentsById = new Map(students.map(row => [String(row.ROWID), row]));
      const tripsById = new Map(tripRows.map(row => [String(row.ROWID), row]));
      const typesById = new Map(types.map(row => [String(row.ROWID), row]));
      const today = Date.now();
      const items = submitted.filter(row => !['Approved', 'Missing'].includes(String(row.status))).flatMap(row => {
        const student = studentsById.get(String(row.student_id));
        const trip = student && tripsById.get(String(student.trip_id));
        const type = typesById.get(String(row.document_type_id));
        if (!student || !trip || !type || (assignments && !assignments.has(String(trip.ROWID)))) return [];
        const submittedAt = String(row.submitted_at || row.CREATEDTIME || '');
        const days = submittedAt ? Math.max(0, Math.floor((today - new Date(submittedAt).getTime()) / 86400000)) : 0;
        return [{ id: String(row.ROWID), student: String(student.name || ''), studentId: String(student.student_code), type: String(type.name || ''), status: String(row.status || ''), submitted: dateOnly(submittedAt), waitDays: Number.isFinite(days) ? days : 0, trip: String(trip.title || ''), note: String(row.reject_reason || '') }];
      });
      res.json(items);
    } catch (error) { next(error); }
  });

  router.get('/visa', requirePermission('read', 'visa'), (_req, res) => res.json([]));

  router.post('/documents/:id/review', requireRole('Super Admin', 'Travel Manager', 'Visa Officer'), requirePermission('review', 'documents'), async (req, res, next) => {
    try {
      const input = documentReviewSchema.parse(req.body || {});
      if (input.decision === 'reject' && !input.reason) throw new HttpError(400, 'VALIDATION_ERROR', 'A reason is required when rejecting a document.');
      const id = numericRowId(req.params.id, 'documentId');
      const before = await documentsRepo.getByRowId(req.catalyst.zcql(), id);
      if (!before) throw new HttpError(404, 'DOCUMENT_NOT_FOUND', 'Document was not found.');
      await ensureAuditLog(req);
      const status = input.decision === 'approve' ? 'Approved' : 'Rejected';
      await req.catalyst.datastore().table('student_documents').updateRow({ ROWID: id, status, reject_reason: input.decision === 'approve' ? '' : input.reason, reviewed_at: catalystDateTime(), reviewed_by: req.auth.userId });
      await writeAuditEvent(req, { action: `document.${input.decision}`, entityType: 'student_document', entityId: id, before: { status: before.status }, after: { status, reason: input.decision === 'reject' ? input.reason : '' } });
      res.json({ id: String(id), status });
    } catch (error) { next(error instanceof z.ZodError ? new HttpError(400, 'VALIDATION_ERROR', 'Document review input is invalid.') : error); }
  });

  router.post('/payments/:id/reconcile', requireRole('Super Admin', 'Accounts'), requirePermission('reconcile', 'payments'), async (req, res, next) => {
    try {
      const input = reconcileSchema.parse(req.body || {});
      const paymentRef = String(req.params.id || '').trim();
      if (!paymentRef || paymentRef.length > 120) throw new HttpError(400, 'VALIDATION_ERROR', 'Payment reference is invalid.');
      const rows = await selectAll(req.catalyst.zcql(), `SELECT * FROM payments WHERE payment_ref = '${escapeSqlString(paymentRef)}'`, 'payments');
      const before = rows[0];
      if (!before) throw new HttpError(404, 'PAYMENT_NOT_FOUND', 'Payment was not found.');
      const id = numericRowId(before.ROWID, 'paymentId');
      await ensureAuditLog(req);
      await req.catalyst.datastore().table('payments').updateRow({ ROWID: id, reconciled: input.reconciled, reconciled_by: req.auth.userId });
      await writeAuditEvent(req, { action: 'payment.reconcile', entityType: 'payment', entityId: id, before: { reconciled: before.reconciled }, after: { reconciled: input.reconciled } });
      res.json({ id: String(id), reconciled: input.reconciled });
    } catch (error) { next(error instanceof z.ZodError ? new HttpError(400, 'VALIDATION_ERROR', 'Payment reconciliation input is invalid.') : error); }
  });

  router.get('/audit', requirePermission('read', 'audit'), async (req, res, next) => {
    try {
      const page = Math.max(1, Math.min(1000, Number.parseInt(String(req.query.page || '1'), 10) || 1));
      const pageSize = Math.max(10, Math.min(100, Number.parseInt(String(req.query.pageSize || '25'), 10) || 25));
      const rows = await req.catalyst.zcql().executeZCQLQuery('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 500');
      const events = (rows || []).map(row => row.audit_log || row);
      const action = typeof req.query.action === 'string' ? req.query.action : '';
      const actor = typeof req.query.actor === 'string' ? req.query.actor : '';
      const filtered = events.filter(event => (!action || String(event.action).includes(action)) && (!actor || String(event.actor_user_id).includes(actor)));
      const start = (page - 1) * pageSize;
      res.json({ items: filtered.slice(start, start + pageSize), page, pageSize, total: filtered.length });
    } catch (error) { next(error); }
  });

  router.post('/audit/export', requireRole('Super Admin'), async (req, res, next) => {
    try {
      const input = exportSchema.parse(req.body || {});
      await writeAuditEvent(req, { action: 'audit.export', entityType: 'audit_log', after: { filters: input.filters, format: input.format } });
      const rows = await req.catalyst.zcql().executeZCQLQuery('SELECT * FROM audit_log ORDER BY created_at DESC LIMIT 500');
      const events = (rows || []).map(row => row.audit_log || row);
      const filtered = events.filter(event => (!input.filters.action || String(event.action).includes(input.filters.action)) && (!input.filters.actor || String(event.actor_user_id).includes(input.filters.actor)));
      const fields = ['created_at', 'actor_user_id', 'actor_role', 'action', 'entity_type', 'entity_id', 'ip_address'];
      const csv = [fields.join(','), ...filtered.map(event => fields.map(field => `"${String(event[field] ?? '').replace(/"/g, '""')}"`).join(','))].join('\r\n');
      res.type('text/csv').attachment('audit-log.csv').send(csv);
    } catch (error) { next(error instanceof z.ZodError ? new HttpError(400, 'VALIDATION_ERROR', 'Export filters are invalid.') : error); }
  });

  router.post('/guide/photos/:id/approve', requireRole('Super Admin'), async (req, res, next) => {
    try {
      const photoId = String(req.params.id).replace(/'/g, "''");
      const rows = await req.catalyst.zcql().executeZCQLQuery(`SELECT * FROM gallery_media WHERE media_id = '${photoId}' LIMIT 1`);
      const photo = rows?.[0]?.gallery_media || rows?.[0];
      if (!photo) throw new HttpError(404, 'PHOTO_NOT_FOUND', 'Photo was not found.');
      await req.catalyst.datastore().table('gallery_media').updateRow({ ROWID: photo.ROWID, status: 'Published' });
      await writeAuditEvent(req, { action: 'guide.photo.approve', entityType: 'gallery_media', entityId: photoId, before: { status: photo.status }, after: { status: 'Published' } });
      res.json({ id: photoId, status: 'Published' });
    } catch (error) { next(error); }
  });

  router.post('/trips/:tripId/parents/:parentId/reveal', requirePermission('reveal', 'contacts'), requireTripScope({ param: 'tripId' }), async (req, res, next) => {
    try {
      const input = revealSchema.parse(req.body || {});
      const tripId = numericRowId(req.params.tripId, 'tripId');
      const parentId = numericRowId(req.params.parentId, 'parentId');
      const rows = await req.catalyst.zcql().executeZCQLQuery(`SELECT parents.ROWID, parents.email, parents.phone FROM parents, parent_student_links, students WHERE parents.ROWID = ${parentId} AND parent_student_links.parent_id = parents.ROWID AND students.ROWID = parent_student_links.student_id AND students.trip_id = ${tripId} LIMIT 1`);
      const parent = rows?.[0]?.parents || rows?.[0];
      if (!parent) throw new HttpError(404, 'CONTACT_NOT_FOUND', 'No linked parent contact was found for this trip.');
      await writeAuditEvent(req, { action: 'contact.reveal', entityType: 'parent', entityId: parentId, after: { fields: input.fields, tripId } });
      const contact = {};
      for (const field of input.fields) contact[field] = parent[field] ?? null;
      res.json({ contact });
    } catch (error) { next(error instanceof z.ZodError ? new HttpError(400, 'VALIDATION_ERROR', 'Reveal fields are invalid.') : error); }
  });

  return router;
}

module.exports = { createAdminRouter };
