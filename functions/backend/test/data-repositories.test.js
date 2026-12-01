'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { PAGE_SIZE, rowsOf, selectAll, escapeSqlString, numericRowId } = require('../src/data/query');
const students = require('../src/data/students');
const { lockSteps, selectAction, buildDashboard } = require('../src/data/journey');

test('rowsOf unwraps Catalyst table-keyed rows and plain rows', () => {
  assert.deepEqual(rowsOf([{ students: { ROWID: '2' } }, { ROWID: '3' }, null], 'students'), [{ ROWID: '2' }, { ROWID: '3' }]);
});

test('backend journey helpers follow shared frontend contract fixtures', () => {
  const fixtures = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../../shared/journey-fixtures.json'), 'utf8'));
  for (const fixture of fixtures) {
    if (fixture.actions) assert.equal(selectAction(fixture.actions).kind, fixture.selected, fixture.name);
    if (fixture.steps) assert.deepEqual(lockSteps(fixture.steps).map(step => step.status), fixture.expectedStatuses, fixture.name);
  }
});

test('dashboard builder maps Data Store rows to rupees and safe response fields', () => {
  const payload = buildDashboard({
    now: new Date('2026-12-01T12:00:00'),
    student: { ROWID: '11', student_code: 'stu-001', name: 'Aarav Sharma', initials: 'AS', class_name: 'Class 9-A', registration_status: 'Completed', consent_received: true, readiness_pct: 80, medical_notes: 'private' },
    trip: { tour_id: 'MTB-JPN-2026-041', title: 'Japan Program', destination: 'Japan', start_date: '2026-10-12', end_date: '2026-10-20', school_id: '13' },
    school: { name: 'Greenfield' },
    installments: [{ name: 'Visa Stage', amount_paise: '100000', due_date: '2026-11-15', status: 'Overdue' }, { name: 'Paid', amount_paise: '300000', due_date: '2026-09-01', status: 'Paid' }],
    documentTypes: [{ ROWID: '21', name: 'Passport', doc_group: 'Identity', hint: 'Photo page' }],
    studentDocuments: [{ document_type_id: '21', status: 'Rejected', reject_reason: 'Unreadable' }],
  });
  assert.deepEqual(payload.balance, { total: 4000, paid: 3000, remaining: 1000 });
  assert.equal(payload.actions[0].kind, 'overdue-payment');
  assert.equal(payload.actions[0].amount, 1000);
  assert.equal(payload.actions[1].kind, 'rejected-document');
  assert.equal(payload.student.id, 'stu-001');
  assert.equal(JSON.stringify(payload).includes('medical_notes'), false);
  assert.equal(JSON.stringify(payload).includes('ROWID'), false);
});

test('selectAll paginates at no more than 300 and unwraps each page', async () => {
  const queries = [];
  const zcql = { async executeZCQLQuery(query) {
    queries.push(query);
    const offset = Number(query.match(/LIMIT (\d+), (\d+)$/)[1]);
    const count = Number(query.match(/LIMIT (\d+), (\d+)$/)[2]);
    return Array.from({ length: offset === 0 ? count : 2 }, (_, index) => ({ students: { ROWID: String(offset + index) } }));
  } };
  const rows = await selectAll(zcql, 'SELECT * FROM students', 'students');
  assert.equal(PAGE_SIZE, 300);
  assert.equal(rows.length, 302);
  assert.deepEqual(queries, ['SELECT * FROM students LIMIT 0, 300', 'SELECT * FROM students LIMIT 300, 300']);
});

test('repositories escape text and reject invalid relationship ROWIDs', async () => {
  assert.equal(escapeSqlString("O'Neil"), "O''Neil");
  assert.throws(() => numericRowId('1 OR 1=1'), /ROWID/);
  let query = '';
  const zcql = { async executeZCQLQuery(value) { query = value; return [{ students: { ROWID: '1', student_code: 'stu-001' } }]; } };
  const student = await students.getByCode(zcql, 'stu-001');
  assert.match(query, /stu-001/);
  assert.equal(student.ROWID, '1');
  assert.equal(await students.getByCode(zcql, "stu-o'neil"), null);
  assert.match(query, /stu-001/);
});
