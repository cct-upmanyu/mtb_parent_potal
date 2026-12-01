'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const { createAdminRouter } = require('../src/admin/routes');
const { requireRole, errorHandler } = require('../src/auth/middleware');

function fixture({ role = 'Super Admin', auditMissing = false } = {}) {
  const state = {
    Portal_Credentials: [
      { ROWID: '101', full_name: 'Parent One', email: 'parent@example.com', user_role: 'Parent', account_status: 'Active', password_hash: 'SECRET_HASH', password_setup_token_hash: 'SECRET_TOKEN' },
      { ROWID: '102', full_name: 'Guide One', email: 'guide@example.com', user_role: 'Guide', account_status: 'Active', password_hash: 'SECRET_HASH', password_setup_token_hash: 'SECRET_TOKEN' },
      { ROWID: '201', full_name: 'Travel Manager', email: 'manager@example.com', user_role: 'Travel Manager', account_status: 'Active' },
    ],
    parents: [{ ROWID: '501', user_id: '101', display_name: 'Parent One', email: 'parent@example.com' }],
    students: [
      { ROWID: '601', student_code: 'S-1', name: 'Student One', trip_id: '301' },
      { ROWID: '602', student_code: 'S-2', name: 'Student Two', trip_id: '302' },
      { ROWID: '603', student_code: 'S-3', name: 'Student Three', trip_id: '301' },
    ],
    trips: [{ ROWID: '301', title: 'Japan Program', destination: 'Japan' }, { ROWID: '302', title: 'Singapore Program', destination: 'Singapore' }],
    parent_student_links: [{ ROWID: '701', parent_id: '501', student_id: '601', relation: 'Parent', is_primary: true }],
    staff_trip_assignments: [
      { ROWID: '801', staff_id: '201', trip_id: '301' },
      { ROWID: '802', staff_id: '102', trip_id: '301' },
    ],
    audit_log: [], writes: [],
  };
  const catalyst = {
    state,
    zcql: () => ({ executeZCQLQuery: async query => {
      const tableName = query.match(/FROM\s+(\w+)/i)?.[1];
      if (tableName === 'audit_log' && auditMissing) throw new Error('audit missing');
      let rows = state[tableName];
      if (!rows) throw new Error(`unknown table ${tableName}`);
      const userId = query.match(/ROWID\s*=\s*(\d+)/i)?.[1];
      const staffId = query.match(/staff_id\s*=\s*(\d+)/i)?.[1];
      const parentId = query.match(/parent_id\s*=\s*(\d+)/i)?.[1];
      const userForeignId = query.match(/user_id\s*=\s*'((?:''|[^'])*)'/i)?.[1]?.replace(/''/g, "'");
      const studentCode = query.match(/student_code\s*=\s*'((?:''|[^'])*)'/i)?.[1]?.replace(/''/g, "'");
      if (userId) rows = rows.filter(row => String(row.ROWID) === userId);
      if (staffId) rows = rows.filter(row => String(row.staff_id) === staffId);
      if (parentId) rows = rows.filter(row => String(row.parent_id) === parentId);
      if (userForeignId) rows = rows.filter(row => String(row.user_id) === userForeignId);
      if (studentCode) rows = rows.filter(row => row.student_code === studentCode);
      const offset = Number(query.match(/LIMIT\s+(\d+)\s*,/i)?.[1] || 0);
      const limit = Number(query.match(/LIMIT\s+(?:\d+\s*,\s*)?(\d+)/i)?.[1] || 500);
      return rows.slice(offset, offset + limit).map(row => ({ [tableName]: { ...row } }));
    } }),
    datastore: () => ({ table: tableName => ({
      insertRow: async row => { const inserted = { ...row, ROWID: String(900 + state.writes.length) }; state.writes.push({ table: tableName, type: 'insert', row: inserted }); state[tableName].push(inserted); return inserted; },
      deleteRow: async id => { state.writes.push({ table: tableName, type: 'delete', id }); state[tableName] = state[tableName].filter(row => String(row.ROWID) !== String(id)); },
      updateRow: async row => { state.writes.push({ table: tableName, type: 'update', row }); return row; },
    }) }),
  };
  catalyst.__role = role;
  return catalyst;
}

async function startServer(t, catalyst) {
  const app = express(); app.use(express.json());
  app.use((req, _res, next) => { req.catalyst = catalyst; req.auth = { userId: '201', role: catalyst.__role, profileId: catalyst.__role === 'Travel Manager' ? '201' : '201' }; next(); });
  app.use('/api/admin', requireRole('Super Admin', 'Travel Manager'), createAdminRouter()); app.use(errorHandler);
  const server = await new Promise(resolve => { const listener = app.listen(0, '127.0.0.1', () => resolve(listener)); });
  t.after(() => server.close()); return `http://127.0.0.1:${server.address().port}/api/admin`;
}

test('admin user list supports filters and never returns credentials or setup tokens', async t => {
  const catalyst = fixture(); const base = await startServer(t, catalyst);
  const response = await fetch(`${base}/users?role=Parent&status=Active`);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.users.length, 1);
  assert.equal(result.users[0].id, '101');
  assert.deepEqual(result.users[0].student_codes, ['S-1']);
  assert.equal(JSON.stringify(result).includes('SECRET'), false);
  assert.deepEqual(result.trips.map(trip => trip.id), ['301', '302']);
});

test('Travel Manager can add an in-scope parent link; out-of-scope links are denied', async t => {
  const catalyst = fixture({ role: 'Travel Manager' }); const base = await startServer(t, catalyst);
  const add = (code) => fetch(`${base}/users/101/links`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'add', student_codes: [code] }) });
  assert.equal((await add('S-3')).status, 200);
  const denied = await add('S-2'); assert.equal(denied.status, 403);
  assert.equal(catalyst.state.parent_student_links.some(row => String(row.student_id) === '603'), true);
  assert.equal(catalyst.state.writes.filter(write => write.table === 'audit_log').length, 1);
});

test('Trip assignment route validates row ids and writes audit events', async t => {
  const catalyst = fixture(); const base = await startServer(t, catalyst);
  const response = await fetch(`${base}/users/102/trips`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'add', trip_ids: ['302'] }) });
  assert.equal(response.status, 200);
  assert.equal(catalyst.state.staff_trip_assignments.some(row => row.staff_id === '102' && row.trip_id === '302'), true);
  assert.equal(catalyst.state.writes.some(write => write.table === 'audit_log'), true);
  const invalid = await fetch(`${base}/users/102/trips`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'add', trip_ids: ['not-a-rowid'] }) });
  assert.equal(invalid.status, 400);
});

test('user relationship writes fail closed if audit_log is unavailable', async t => {
  const catalyst = fixture({ auditMissing: true }); const base = await startServer(t, catalyst);
  const response = await fetch(`${base}/users/101/links`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'add', student_codes: ['S-3'] }) });
  assert.equal(response.status, 503);
  assert.equal(catalyst.state.parent_student_links.some(row => String(row.student_id) === '603'), false);
  assert.equal(catalyst.state.writes.length, 0);
});


