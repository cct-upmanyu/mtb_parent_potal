'use strict';

const { rowsOf, selectAll, escapeSqlString, numericRowId } = require('./query');

async function getByUserId(zcql, userId) {
  const id = String(userId ?? '');
  if (!/^\d{1,20}$/.test(id)) return null;
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM parents WHERE user_id = '${escapeSqlString(id)}' LIMIT 1`), 'parents');
  return rows[0] ?? null;
}

async function getByRowId(zcql, rowId) {
  const id = numericRowId(rowId, 'parentId');
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM parents WHERE ROWID = ${id} LIMIT 1`), 'parents');
  return rows[0] ?? null;
}

async function listLinkedStudents(zcql, parentRowId) {
  const parentId = numericRowId(parentRowId, 'parentId');
  const links = await selectAll(zcql, `SELECT * FROM parent_student_links WHERE parent_id = ${parentId}`, 'parent_student_links');
  const students = [];
  for (const link of links) {
    const studentId = numericRowId(link.student_id, 'studentId');
    const result = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM students WHERE ROWID = ${studentId} LIMIT 1`), 'students')[0];
    if (result) students.push({ link, student: result });
  }
  return students;
}

module.exports = { getByUserId, getByRowId, listLinkedStudents };
