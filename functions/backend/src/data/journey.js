'use strict';

const ACTION_RANK = ['overdue-payment', 'rejected-document', 'missing-document', 'upcoming-payment', 'visa-task'];

function titleCase(value) { return String(value || '').replace(/\b\w/g, letter => letter.toUpperCase()); }
function paiseToRupees(value) {
  const amount = Number(value || 0);
  return Number.isFinite(amount) ? amount / 100 : 0;
}
function lockSteps(steps) {
  let open = true;
  return steps.map(step => {
    if (!open) return { ...step, status: 'Locked' };
    if (step.status !== 'Completed') open = false;
    return { ...step };
  });
}
function selectAction(actions) {
  for (const kind of ACTION_RANK) {
    const match = actions.find(action => action.kind === kind);
    if (match) return match;
  }
  return { kind: 'none', title: 'All set', detail: 'Your next milestone is coming up soon.' };
}

function buildDashboard({ student, trip, school, installments, documentTypes, studentDocuments, now = new Date() }) {
  const today = new Date(now);
  today.setHours(0, 0, 0, 0);
  const dateString = value => String(value || '').slice(0, 10);
  const documentsByType = new Map(studentDocuments.map(document => [String(document.document_type_id), document]));
  const resolvedDocuments = documentTypes.map(type => ({ type, document: documentsByType.get(String(type.ROWID)) || null }));
  const paymentRows = installments.map(row => ({
    row,
    status: String(row.status || 'Upcoming'),
    due: dateString(row.due_date),
    dueTime: new Date(`${dateString(row.due_date)}T00:00:00`).getTime(),
  }));
  const unpaid = paymentRows.filter(({ status }) => !['Paid', 'Waived'].includes(status));
  const overdue = unpaid.filter(({ status, dueTime }) => status === 'Overdue' || status === 'Due' || (Number.isFinite(dueTime) && dueTime < today.getTime()));
  const dueSoon = unpaid.filter(({ status, dueTime }) => status === 'Upcoming' && dueTime >= today.getTime() && dueTime <= today.getTime() + 30 * 86400000);

  const missingDocs = resolvedDocuments.filter(({ document }) => !document || document.status === 'Missing');
  const returnedDocs = resolvedDocuments.filter(({ document }) => document && ['Rejected', 'Re-upload required'].includes(document.status));
  const pendingDocs = resolvedDocuments.filter(({ document }) => document && ['Under review', 'In review'].includes(document.status));
  const approvedDocs = resolvedDocuments.filter(({ document }) => document && document.status === 'Approved');
  const allDocsApproved = resolvedDocuments.length > 0 && approvedDocs.length === resolvedDocuments.length;
  const registrationDone = String(student.registration_status || '').toLowerCase() === 'completed';
  const consentDone = student.consent_received === true || String(student.consent_received).toLowerCase() === 'true';
  const paymentDone = unpaid.length === 0;
  const docsStatus = !resolvedDocuments.length ? 'Action required' : returnedDocs.length ? 'Re-upload required' : missingDocs.length ? 'Action required' : pendingDocs.length ? 'In review' : 'Completed';

  const steps = lockSteps([
    { name: 'Registration', status: registrationDone ? 'Completed' : 'Action required', description: registrationDone ? 'Registration details have been completed.' : 'Complete registration details for this traveller.' },
    { name: 'Consent & Details', status: consentDone ? 'Completed' : 'Action required', description: consentDone ? 'Parent consent has been received.' : 'Parent consent and traveller details are still needed.' },
    { name: 'Payments', status: paymentDone ? 'Completed' : overdue.length ? 'Action required' : 'In review', description: paymentDone ? 'All trip installments are paid or waived.' : overdue.length ? `${overdue.length} installment${overdue.length === 1 ? ' is' : 's are'} overdue.` : 'Your installment plan is in progress.' },
    { name: 'Travel Documents', status: docsStatus, description: !resolvedDocuments.length ? 'Document checklist is not configured yet.' : returnedDocs.length ? `${returnedDocs.length} document${returnedDocs.length === 1 ? ' needs' : 's need'} an update.` : missingDocs.length ? `${missingDocs.length} required document${missingDocs.length === 1 ? ' is' : 's are'} missing.` : pendingDocs.length ? 'Submitted documents are being reviewed.' : 'All listed travel documents are approved.' },
    { name: 'Visa', status: allDocsApproved ? 'In review' : 'Locked', description: allDocsApproved ? 'Visa progress will appear here when configured.' : 'Complete travel documents to continue with visa preparation.' },
    { name: 'Travel Ready', status: Number(student.readiness_pct) >= 100 ? 'Completed' : 'Action required', description: Number(student.readiness_pct) >= 100 ? 'This traveller is marked ready.' : 'Your travel team will confirm readiness when all preparations are complete.' },
  ]);

  const actions = [];
  for (const { row, due } of overdue) actions.push({ kind: 'overdue-payment', title: `Pay ${row.name || row.stage || 'installment'}`, detail: `Overdue since ${due || 'the due date'}`, amount: paiseToRupees(row.amount_paise), ...(due ? { dueDate: due } : {}) });
  for (const { type, document } of returnedDocs) actions.push({ kind: 'rejected-document', title: `Update ${type.name}`, detail: document.reject_reason || 'The document needs to be submitted again.' });
  for (const { type } of missingDocs) actions.push({ kind: 'missing-document', title: `Upload ${type.name}`, detail: type.hint || 'This document is needed for the trip.' });
  for (const { row, due } of dueSoon) actions.push({ kind: 'upcoming-payment', title: `Upcoming ${row.name || row.stage || 'installment'}`, detail: `Due ${due}`, amount: paiseToRupees(row.amount_paise), ...(due ? { dueDate: due } : {}) });
  actions.sort((left, right) => ACTION_RANK.indexOf(left.kind) - ACTION_RANK.indexOf(right.kind));

  const totalPaise = installments.reduce((sum, row) => sum + Number(row.amount_paise || 0), 0);
  const paidPaise = installments.filter(row => String(row.status) === 'Paid').reduce((sum, row) => sum + Number(row.amount_paise || 0), 0);
  return {
    student: { id: String(student.student_code), name: String(student.name || ''), initials: String(student.initials || ''), className: String(student.class_name || '') },
    trip: { title: String(trip.title || ''), tourId: String(trip.tour_id || ''), destination: String(trip.destination || ''), startDate: dateString(trip.start_date), endDate: dateString(trip.end_date), school: String(school?.name || '') },
    liveUpdate: null,
    steps,
    actions,
    balance: { total: paiseToRupees(totalPaise), paid: paiseToRupees(paidPaise), remaining: paiseToRupees(Math.max(0, totalPaise - paidPaise)) },
  };
}

module.exports = { buildDashboard, lockSteps, selectAction, paiseToRupees };
