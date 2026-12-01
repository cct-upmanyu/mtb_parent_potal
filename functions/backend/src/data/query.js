'use strict';

function escapeSqlString(value) { return String(value).replace(/'/g, "''"); }
function numericRowId(value, field = 'id') {
  const text = String(value ?? '');
  if (!/^\d{1,20}$/.test(text)) throw new Error(`${field} must be a Data Store ROWID.`);
  return text;
}

const PAGE_SIZE = 300;

function rowsOf(result, tableName) {
  return (result || [])
    .map(row => row?.[tableName] ?? row)
    .filter(row => row && typeof row === 'object');
}

async function selectAll(zcql, selectFromWhere, tableName, pageSize = PAGE_SIZE) {
  const rows = [];
  for (let offset = 0; ; offset += pageSize) {
    const page = await zcql.executeZCQLQuery(`${selectFromWhere} LIMIT ${offset}, ${pageSize}`);
    const current = rowsOf(page, tableName);
    rows.push(...current);
    if (current.length < pageSize) return rows;
  }
}

module.exports = { PAGE_SIZE, rowsOf, selectAll, escapeSqlString, numericRowId };
