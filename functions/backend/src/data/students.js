'use strict';

const { rowsOf, selectAll, escapeSqlString, numericRowId } = require('./query');

async function getByCode(zcql, studentCode) {
  const code = String(studentCode ?? '');
  if (!/^[a-zA-Z0-9-]{1,40}$/.test(code)) return null;
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM students WHERE student_code = '${escapeSqlString(code)}' LIMIT 1`), 'students');
  return rows[0] ?? null;
}

async function getByRowId(zcql, rowId) {
  const id = numericRowId(rowId, 'studentId');
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM students WHERE ROWID = ${id} LIMIT 1`), 'students');
  return rows[0] ?? null;
}

async function listByTrip(zcql, tripRowId) {
  const id = numericRowId(tripRowId, 'tripId');
  return selectAll(zcql, `SELECT * FROM students WHERE trip_id = ${id}`, 'students');
}

async function listAll(zcql) { return selectAll(zcql, 'SELECT * FROM students', 'students'); }

module.exports = { getByCode, getByRowId, listByTrip, listAll };
