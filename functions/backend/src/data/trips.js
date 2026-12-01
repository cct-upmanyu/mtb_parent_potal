'use strict';

const { rowsOf, selectAll, escapeSqlString, numericRowId } = require('./query');

async function getByRowId(zcql, rowId) {
  const id = numericRowId(rowId, 'tripId');
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM trips WHERE ROWID = ${id} LIMIT 1`), 'trips');
  return rows[0] ?? null;
}

async function getByTourId(zcql, tourId) {
  const id = String(tourId ?? '');
  if (!/^[A-Za-z0-9-]{1,80}$/.test(id)) return null;
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM trips WHERE tour_id = '${escapeSqlString(id)}' LIMIT 1`), 'trips');
  return rows[0] ?? null;
}

async function getSchool(zcql, schoolRowId) {
  const id = numericRowId(schoolRowId, 'schoolId');
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM schools WHERE ROWID = ${id} LIMIT 1`), 'schools');
  return rows[0] ?? null;
}

async function listAll(zcql) { return selectAll(zcql, 'SELECT * FROM trips', 'trips'); }

module.exports = { getByRowId, getByTourId, getSchool, listAll };
