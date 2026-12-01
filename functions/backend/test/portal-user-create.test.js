'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createPortalAuthRouter } = require('../src/auth/portal-routes');

async function userCreateServer(t, { role = 'Super Admin', auditMissing = false } = {}) {
  const state = {
    Portal_Credentials: [{ ROWID: '70', email: 'admin@example.com', full_name: 'Admin', user_role: 'Super Admin', account_status: 'Active' }],
    parents: [], parent_student_links: [], staff_trip_assignments: [],
    students: [{ ROWID: '11', student_code: 'STU-1', name: 'Aarav', trip_id: '31' }, { ROWID: '12', student_code: 'STU-2', name: 'Ananya', trip_id: '32' }],
    trips: [{ ROWID: '31', title: 'Japan' }, { ROWID: '32', title: 'Singapore' }], audit_log: [], writes: [],
  };
  const catalyst = {
    state,
    zcql: () => ({ executeZCQLQuery: async query => {
      const tableName = query.match(/FROM\s+(\w+)/i)?.[1];
      if (tableName === 'audit_log' && auditMissing) throw new Error('audit table missing');
      const rows = state[tableName]; if (!rows) throw new Error(`unknown table ${tableName}`);
      const email = query.match(/email\s*=\s*'((?:''|[^'])*)'/i)?.[1]?.replace(/''/g, "'");
      const code = query.match(/student_code\s*=\s*'((?:''|[^'])*)'/i)?.[1]?.replace(/''/g, "'");
      const staffId = query.match(/staff_id\s*=\s*(\d+)/i)?.[1];
      const rowId = query.match(/ROWID\s*=\s*(\d+)/i)?.[1];
      const filtered = rows.filter(row => (email === undefined || row.email === email) && (code === undefined || row.student_code === code) && (staffId === undefined || String(row.staff_id) === staffId) && (rowId === undefined || String(row.ROWID) === rowId));
      const offset = Number(query.match(/LIMIT\s+(\d+)\s*,/i)?.[1] || 0); const limit = Number(query.match(/LIMIT\s+(?:\d+\s*,\s*)?(\d+)/i)?.[1] || 500);
      return filtered.slice(offset, offset + limit).map(row => ({ [tableName]: { ...row } }));
    } }),
    datastore: () => ({ table: tableName => ({
      insertRow: async row => { const id = tableName === 'Portal_Credentials' ? String(101 + state.Portal_Credentials.length) : String(800 + state.writes.length); const inserted = { ...row, ROWID: id }; state[tableName].push(inserted); state.writes.push({ table: tableName, row: inserted }); return inserted; },
      updateRow: async row => { state.writes.push({ table: tableName, row }); return row; },
    }) }),
  };
  const app = express(); app.use(express.json());
  app.use((req, _res, next) => { req.catalyst = catalyst; req.auth = { userId: '70', role, profileId: '70' }; next(); });
  app.use('/', createPortalAuthRouter());
  const server = await new Promise(resolve => { const instance = app.listen(0, '127.0.0.1', () => resolve(instance)); }); t.after(() => server.close());
  return { catalyst, url: `http://127.0.0.1:${server.address().port}` };
}

test('creating a Parent provisions the profile and optional student links with string account ROWID', async t => {
  const { catalyst, url } = await userCreateServer(t);
  const response = await fetch(`${url}/create-user`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ full_name: 'Priya Sharma', email: 'priya@example.com', role: 'Parent', phone: '+91 9876543210', student_codes: ['STU-1'] }) });
  assert.equal(response.status, 201);
  const result = (await response.json()).data;
  assert.equal(result.user_role, 'Parent');
  assert.equal(catalyst.state.parents[0].user_id, result.id);
  assert.equal(typeof catalyst.state.parents[0].user_id, 'string');
  assert.equal(catalyst.state.parents[0].phone, '+91 9876543210');
  assert.equal(catalyst.state.parent_student_links[0].parent_id, catalyst.state.parents[0].ROWID);
  assert.equal(catalyst.state.parent_student_links[0].student_id, '11');
  assert.equal(catalyst.state.writes.some(write => write.table === 'audit_log'), true);
});

test('creating a Guide adds requested trip assignments', async t => {
  const { catalyst, url } = await userCreateServer(t);
  const response = await fetch(`${url}/create-user`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ full_name: 'Guide One', email: 'guide@example.com', role: 'Guide', trip_ids: ['31'] }) });
  assert.equal(response.status, 201);
  assert.equal(catalyst.state.staff_trip_assignments[0].staff_id, (await response.json()).data.id);
  assert.equal(catalyst.state.staff_trip_assignments[0].trip_id, '31');
});

test('Travel Manager can create only Parent or Guide accounts scoped to assigned trips', async t => {
  const { catalyst, url } = await userCreateServer(t, { role: 'Travel Manager' });
  catalyst.state.staff_trip_assignments.push({ ROWID: '90', staff_id: '70', trip_id: '31' });
  const offTrip = await fetch(`${url}/create-user`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ full_name: 'Wrong Guide', email: 'wrong@example.com', role: 'Guide', trip_ids: ['32'] }) });
  assert.equal(offTrip.status, 403);
  const staffRole = await fetch(`${url}/create-user`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ full_name: 'Wrong Staff', email: 'staff@example.com', role: 'Accounts' }) });
  assert.equal(staffRole.status, 403);
  assert.equal(catalyst.state.Portal_Credentials.length, 1);
});

test('create-user fails closed before creating credentials when audit_log is missing', async t => {
  const { catalyst, url } = await userCreateServer(t, { auditMissing: true });
  const response = await fetch(`${url}/create-user`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ full_name: 'Guide One', email: 'guide@example.com', role: 'Guide', trip_ids: ['31'] }) });
  assert.equal(response.status, 503);
  assert.equal(catalyst.state.Portal_Credentials.length, 1);
});
