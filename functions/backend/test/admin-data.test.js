'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createAdminRouter } = require('../src/admin/routes');
const { requireAuth, requireRole, errorHandler } = require('../src/auth/middleware');

function createCatalyst({ role = 'Super Admin', assigned = ['31'], auditMissing = false, updates = [] } = {}) {
  return {
    __role: role,
    userManagement: () => ({ getCurrentUser: async () => ({ user_id: '700', role_details: { role_name: role } }) }),
    zcql: () => ({ async executeZCQLQuery(query) {
      if (/FROM\s+staff_profiles\b/i.test(query)) return [{ staff_profiles: { ROWID: '88', user_id: '700', role, display_name: 'Operator' } }];
      if (/FROM\s+parents\b/i.test(query)) return [{ parents: { ROWID: '99', user_id: '900', display_name: 'Priya Sharma', email: 'p@example.com', phone: '+91 9876543210' } }];
      if (/FROM\s+students\b/i.test(query)) return [
        { students: { ROWID: '11', student_code: 'stu-001', name: 'Aarav Sharma', initials: 'AS', class_name: '9-A', trip_id: '31', registration_status: 'Completed', readiness_pct: 90, MODIFIEDTIME: '2026-12-01 10:00:00' } },
        { students: { ROWID: '12', student_code: 'stu-002', name: 'Ananya Sharma', initials: 'AS', class_name: '7-B', trip_id: '32', registration_status: 'In progress', readiness_pct: 30 } },
      ];
      if (/FROM\s+trips\b/i.test(query)) return [
        { trips: { ROWID: '31', tour_id: 'MTB-JPN-2026-041', title: 'Japan Program', destination: 'Japan', school_id: '41', start_date: '2026-10-12', end_date: '2026-10-20', status: 'Active', capacity: 30 } },
        { trips: { ROWID: '32', tour_id: 'MTB-SGP-2026-018', title: 'Singapore Program', destination: 'Singapore', school_id: '42', start_date: '2026-12-04', end_date: '2026-12-09', status: 'Open', capacity: 25 } },
      ];
      if (/FROM\s+schools\b/i.test(query)) return [{ schools: { ROWID: '41', name: 'Greenfield International School' } }];
      if (/FROM\s+document_types\b/i.test(query)) return [{ document_types: { ROWID: '51', name: 'Passport' } }];
      if (/FROM\s+student_documents\b/i.test(query)) return [
        { student_documents: { ROWID: '61', student_id: '11', document_type_id: '51', status: 'Re-upload required', reject_reason: 'Image is unclear', submitted_at: '2026-11-28' } },
      ];
      if (/FROM\s+student_installments\b/i.test(query)) return [{ student_installments: { ROWID: '71', student_id: '11', amount_paise: '2500000', due_date: '2026-08-15', status: 'Overdue', seq: 3 } }];
      if (/FROM\s+payments\b/i.test(query)) return [{ payments: { ROWID: '81', payment_ref: 'PAY-1', student_installment_id: '71', student_id: '11', amount_paise: '2500000', mode: 'UPI', status: 'Captured', gateway_payment_id: 'GW-1', reconciled: 'Pending', paid_at: '2026-11-28' } }];
      if (/FROM\s+parent_student_links\b/i.test(query)) return [{ parent_student_links: { ROWID: '91', parent_id: '99', student_id: '11' } }];
      if (/FROM\s+staff_trip_assignments\b/i.test(query)) return assigned.map(trip_id => ({ staff_trip_assignments: { ROWID: String(trip_id), staff_id: '88', trip_id } }));
      if (/FROM\s+audit_log\b/i.test(query)) { if (auditMissing) throw new Error('Table audit_log does not exist'); return []; }
      throw new Error(`Unexpected query: ${query}`);
    } }),
    datastore: () => ({ table: name => ({ updateRow: async row => { updates.push({ name, row }); return row; }, insertRow: async row => { updates.push({ name, row }); return row; } }) }),
  };
}

async function serverFor(t, catalyst) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { req.catalyst = catalyst; next(); });
  app.use((req, _res, next) => { req.auth = { userId: '700', role: catalyst.__role || 'Super Admin', profileId: '88' }; next(); });
  app.use('/api/admin', requireAuth(), requireRole('Super Admin', 'Travel Manager', 'Accounts', 'Visa Officer'), createAdminRouter());
  app.use(errorHandler);
  const server = await new Promise(resolve => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}/api/admin`;
}

test('admin read APIs return Data Store-backed students, payments, documents and empty visa queue', async t => {
  const base = await serverFor(t, createCatalyst());
  const roster = await (await fetch(`${base}/students`)).json();
  assert.equal(roster.length, 2);
  assert.equal(roster[0].id, 'stu-001');
  assert.equal(roster[0].documents, '0 / 1');
  assert.equal(roster[0].parent, 'Priya Sharma · +91 98••••3210');
  assert.equal(roster[0].tripId, '31');
  const ledger = await (await fetch(`${base}/payments`)).json();
  assert.equal(ledger[0].id, 'PAY-1');
  assert.equal(ledger[0].amount, 25000);
  assert.equal(ledger[0].gatewayId, 'GW-1');
  const documents = await (await fetch(`${base}/documents`)).json();
  assert.equal(documents[0].id, '61');
  assert.equal(documents[0].note, 'Image is unclear');
  assert.deepEqual(await (await fetch(`${base}/visa`)).json(), []);
});

test('Travel Manager admin reads only trips returned by staff assignments', async t => {
  const base = await serverFor(t, createCatalyst({ role: 'Travel Manager', assigned: ['31'] }));
  const roster = await (await fetch(`${base}/students`)).json();
  assert.deepEqual(roster.map(item => item.tripId), ['31']);
});

test('document review and payment reconciliation update rows and write audit events', async t => {
  const updates = [];
  const base = await serverFor(t, createCatalyst({ updates }));
  const review = await fetch(`${base}/documents/61/review`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'reject', reason: 'Please upload a clearer image.' }) });
  assert.equal(review.status, 200);
  assert.deepEqual(await review.json(), { id: '61', status: 'Rejected' });
  const reconcile = await fetch(`${base}/payments/PAY-1/reconcile`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ reconciled: 'Matched' }) });
  assert.equal(reconcile.status, 200);
  assert.deepEqual(await reconcile.json(), { id: '81', reconciled: 'Matched' });
  assert.equal(updates.filter(entry => entry.name === 'student_documents').length, 1);
  assert.equal(updates.find(entry => entry.name === 'payments').row.reconciled_by, '700');
  assert.equal(updates.filter(entry => entry.name === 'audit_log').length, 2);
});

test('admin writes fail closed before mutation when audit_log is missing', async t => {
  const updates = [];
  const base = await serverFor(t, createCatalyst({ auditMissing: true, updates }));
  const response = await fetch(`${base}/documents/61/review`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ decision: 'approve' }) });
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error.code, 'AUDIT_LOG_NOT_CONFIGURED');
  assert.deepEqual(updates, []);
});
