'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createParentDataRouter } = require('../src/data/parent-routes');
const { errorHandler } = require('../src/auth/middleware');

const prior = { enforce: process.env.PORTAL_USERS_ENFORCE, parentRole: process.env.MTB_PARENT_ROLE_ID, guideRole: process.env.MTB_GUIDE_ROLE_ID };
process.env.PORTAL_USERS_ENFORCE = 'strict';
process.env.MTB_PARENT_ROLE_ID = 'role-parent';
process.env.MTB_GUIDE_ROLE_ID = 'role-guide';
test.after(() => {
  if (prior.enforce === undefined) delete process.env.PORTAL_USERS_ENFORCE; else process.env.PORTAL_USERS_ENFORCE = prior.enforce;
  if (prior.parentRole === undefined) delete process.env.MTB_PARENT_ROLE_ID; else process.env.MTB_PARENT_ROLE_ID = prior.parentRole;
  if (prior.guideRole === undefined) delete process.env.MTB_GUIDE_ROLE_ID; else process.env.MTB_GUIDE_ROLE_ID = prior.guideRole;
});

function createCatalyst({ linked = true } = {}) {
  const parent = { ROWID: '900', user_id: '101', display_name: 'Priya Sharma', email: 'parent@example.com' };
  const students = [
    { ROWID: '11', student_code: 'stu-001', name: 'Aarav Sharma', initials: 'AS', class_name: 'Class 9-A', trip_id: '31', registration_status: 'Completed', consent_received: true, readiness_pct: 70, medical_notes: 'do not return' },
    { ROWID: '12', student_code: 'stu-002', name: 'Ananya Sharma', initials: 'AS', class_name: 'Class 7-B', trip_id: '31', registration_status: 'In progress', consent_received: false, readiness_pct: 0 },
  ];
  const trip = { ROWID: '31', tour_id: 'MTB-JPN-2026-041', title: 'Japan Program', destination: 'Tokyo & Kyoto, Japan', school_id: '41', start_date: '2026-10-12', end_date: '2026-10-20' };
  return {
    userManagement: () => ({ getCurrentUser: async () => ({ user_id: '101', role_details: { role_name: 'Parent', role_id: 'role-parent' } }) }),
    zcql: () => ({ async executeZCQLQuery(query) {
      if (/FROM\s+staff_profiles\b/i.test(query)) return [];
      if (/FROM\s+parents\b/i.test(query)) return [{ parents: { ...parent } }];
      if (/FROM\s+Portal_Users\b/i.test(query)) return [{ Portal_Users: { ROWID: '77', auth_user_id: '101', user_role: 'Parent', account_status: 'Active' } }];
      if (/FROM\s+parent_student_links\b/i.test(query)) {
        if (!linked) return [];
        if (!/student_id\s*=/.test(query)) return [{ parent_student_links: { ROWID: '51', parent_id: '900', student_id: '11', relation: 'Parent', is_primary: true } }];
        return /student_id\s*=\s*11\b/.test(query) ? [{ parent_student_links: { ROWID: '51', parent_id: '900', student_id: '11', relation: 'Parent', is_primary: true } }] : [];
      }
      if (/FROM\s+students\b/i.test(query)) {
        const byCode = query.match(/student_code\s*=\s*'([^']+)'/i)?.[1];
        const byId = query.match(/ROWID\s*=\s*(\d+)/i)?.[1];
        const row = students.find(item => item.student_code === byCode || String(item.ROWID) === byId);
        return row ? [{ students: { ...row } }] : [];
      }
      if (/FROM\s+trips\b/i.test(query)) return [{ trips: { ...trip } }];
      if (/FROM\s+schools\b/i.test(query)) return [{ schools: { ROWID: '41', name: 'Greenfield International School' } }];
      if (/FROM\s+student_installments\b/i.test(query)) return [
        { student_installments: { ROWID: '61', name: 'Registration', stage: 'Seat confirmation', amount_paise: '2000000', due_date: '2026-06-15', status: 'Paid' } },
        { student_installments: { ROWID: '62', name: 'Visa stage', stage: 'Visa Stage', amount_paise: '2500000', due_date: '2026-08-15', status: 'Overdue' } },
      ];
      if (/FROM\s+payments\b/i.test(query)) return [{ payments: { ROWID: '91', payment_ref: 'PAY-001', student_installment_id: '61', student_id: '11', amount_paise: '2000000', mode: 'UPI', status: 'Captured', paid_at: '2026-06-12' } }];
      if (/FROM\s+document_types\b/i.test(query)) return [{ document_types: { ROWID: '71', code: 'PASS', name: 'Passport', doc_group: 'Identity', hint: 'Photo page', requires_expiry: true, sort_order: 1 } }];
      if (/FROM\s+student_documents\b/i.test(query)) return [{ student_documents: { ROWID: '81', student_id: '11', document_type_id: '71', status: 'Approved', storage_key: 'never return', file_name: 'passport.pdf', expiry_date: '2030-01-01' } }];
      throw new Error(`Unexpected query: ${query}`);
    } }),
  };
}

async function serverFor(t, catalyst) {
  const app = express();
  app.use((req, _res, next) => { req.catalyst = catalyst; next(); });
  app.use((req, _res, next) => { req.auth = { userId: '101', role: 'Parent', profileId: '900' }; next(); });
  app.use('/api', createParentDataRouter());
  app.use(errorHandler);
  const server = await new Promise(resolve => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
  t.after(() => server.close());
  return `http://127.0.0.1:${server.address().port}`;
}

test('linked Parent receives real Data Store dashboard fields in rupees without private columns', async t => {
  const base = await serverFor(t, createCatalyst());
  const response = await fetch(`${base}/api/students/stu-001/dashboard`);
  assert.equal(response.status, 200);
  const data = await response.json();
  assert.deepEqual(data.student, { id: 'stu-001', name: 'Aarav Sharma', initials: 'AS', className: 'Class 9-A' });
  assert.equal(data.trip.school, 'Greenfield International School');
  assert.deepEqual(data.balance, { total: 45000, paid: 20000, remaining: 25000 });
  assert.equal(data.actions[0].kind, 'overdue-payment');
  assert.equal(JSON.stringify(data).includes('storage_key'), false);
  assert.equal(JSON.stringify(data).includes('medical_notes'), false);
  assert.equal(JSON.stringify(data).includes('ROWID'), false);
});

test('Parent cannot read a student without an explicit parent_student_links row', async t => {
  const base = await serverFor(t, createCatalyst());
  const response = await fetch(`${base}/api/students/stu-002/dashboard`);
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error.code, 'PARENT_LINK_REQUIRED');
});

test('Parent APIs return sanitized payments, documents, trip details, and linked students', async t => {
  const base = await serverFor(t, createCatalyst());
  const [payments, documents, trip, linkedStudents] = await Promise.all([
    fetch(`${base}/api/students/stu-001/payments`).then(response => response.json()),
    fetch(`${base}/api/students/stu-001/documents`).then(response => response.json()),
    fetch(`${base}/api/students/stu-001/trip`).then(response => response.json()),
    fetch(`${base}/api/me/students`).then(response => response.json()),
  ]);
  assert.equal(payments[0].id, 'PAY-001');
  assert.equal(payments[0].amount, 20000);
  assert.equal(payments[1].id, 'installment-2');
  assert.equal(documents[0].status, 'Approved');
  assert.equal(JSON.stringify(documents).includes('storage_key'), false);
  assert.deepEqual(trip, { title: 'Japan Program', tourId: 'MTB-JPN-2026-041', destination: 'Tokyo & Kyoto, Japan', startDate: '2026-10-12', endDate: '2026-10-20', school: 'Greenfield International School' });
  assert.deepEqual(linkedStudents, [{ id: 'stu-001', name: 'Aarav Sharma', initials: 'AS', className: 'Class 9-A', tripTitle: 'Japan Program', tourId: 'MTB-JPN-2026-041' }]);
  assert.equal(JSON.stringify(linkedStudents).includes('ROWID'), false);
});
