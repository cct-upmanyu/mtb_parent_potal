'use strict';

const { rowsOf, selectAll, numericRowId } = require('./query');

async function listTypes(zcql) {
  return selectAll(zcql, 'SELECT * FROM document_types ORDER BY sort_order ASC', 'document_types');
}

async function listByStudent(zcql, studentRowId) {
  const id = numericRowId(studentRowId, 'studentId');
  return selectAll(zcql, `SELECT * FROM student_documents WHERE student_id = ${id}`, 'student_documents');
}

async function listAll(zcql) { return selectAll(zcql, 'SELECT * FROM student_documents', 'student_documents'); }

async function getByRowId(zcql, rowId) {
  const id = numericRowId(rowId, 'documentId');
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM student_documents WHERE ROWID = ${id} LIMIT 1`), 'student_documents');
  return rows[0] ?? null;
}

function joinTypesAndDocuments(types, documents) {
  const documentsByType = new Map();
  for (const document of documents) documentsByType.set(String(document.document_type_id), document);
  return types.map(type => {
    const document = documentsByType.get(String(type.ROWID));
    return {
      name: String(type.name || ''),
      group: String(type.doc_group || 'Other'),
      status: String(document?.status || 'Missing'),
      hint: String(type.hint || ''),
      reason: document?.reject_reason ? String(document.reject_reason) : null,
      expiry: document?.expiry_date ? String(document.expiry_date).slice(0, 10) : null,
    };
  });
}

module.exports = { listTypes, listByStudent, listAll, getByRowId, joinTypesAndDocuments };
