'use strict';

const { rowsOf, selectAll, numericRowId } = require('./query');

async function listInstallmentsByStudent(zcql, studentRowId) {
  const id = numericRowId(studentRowId, 'studentId');
  return selectAll(zcql, `SELECT * FROM student_installments WHERE student_id = ${id} ORDER BY due_date ASC`, 'student_installments');
}

async function listPaymentsByStudent(zcql, studentRowId) {
  const id = numericRowId(studentRowId, 'studentId');
  return selectAll(zcql, `SELECT * FROM payments WHERE student_id = ${id} ORDER BY paid_at DESC`, 'payments');
}

function joinInstallments(installments, paymentRows) {
  const byInstallment = new Map();
  for (const payment of paymentRows) {
    const key = String(payment.student_installment_id ?? '');
    const current = byInstallment.get(key);
    if (!current || String(payment.paid_at || '') > String(current.paid_at || '')) byInstallment.set(key, payment);
  }
  return installments.map((installment, index) => {
    const payment = byInstallment.get(String(installment.ROWID)) || null;
    const seq = Number(installment.seq || index + 1);
    return {
      id: String(payment?.payment_ref || `installment-${seq}`),
      name: String(installment.name || installment.stage || `Installment ${seq}`),
      stage: String(installment.stage || ''),
      due: String(installment.due_date || '').slice(0, 10),
      amount: Number(installment.amount_paise || 0) / 100,
      status: String(installment.status || 'Upcoming'),
      paidOn: payment?.paid_at ? String(payment.paid_at) : installment.paid_on ? String(installment.paid_on) : null,
      mode: payment?.mode ? String(payment.mode) : null,
    };
  });
}

async function getInstallment(zcql, rowId) {
  const id = numericRowId(rowId, 'installmentId');
  const rows = rowsOf(await zcql.executeZCQLQuery(`SELECT * FROM student_installments WHERE ROWID = ${id} LIMIT 1`), 'student_installments');
  return rows[0] ?? null;
}

async function listAllInstallments(zcql) { return selectAll(zcql, 'SELECT * FROM student_installments', 'student_installments'); }
async function listAllPayments(zcql) { return selectAll(zcql, 'SELECT * FROM payments', 'payments'); }

module.exports = { listInstallmentsByStudent, listPaymentsByStudent, joinInstallments, getInstallment, listAllInstallments, listAllPayments };
