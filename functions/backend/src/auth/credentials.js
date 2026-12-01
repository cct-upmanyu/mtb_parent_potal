'use strict';

const { rowsOf, selectAll, numericRowId, escapeSqlString } = require('../data/query');

const TABLE = 'Portal_Credentials';

async function getByEmail(zcql, email) {
  const normalized = String(email || '').trim().toLowerCase();
  if (!normalized || normalized.length > 254) return null;
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM ${TABLE} WHERE email = '${escapeSqlString(normalized)}' LIMIT 1`), TABLE);
  return rows[0] ?? null;
}

async function getByRowId(zcql, rowId) {
  const id = numericRowId(rowId, 'accountId');
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM ${TABLE} WHERE ROWID = ${id} LIMIT 1`), TABLE);
  return rows[0] ?? null;
}

async function listAll(zcql) { return selectAll(zcql, `SELECT * FROM ${TABLE}`, TABLE); }

function table(catalyst) { return catalyst.datastore().table(TABLE); }

module.exports = { TABLE, getByEmail, getByRowId, listAll, table };
