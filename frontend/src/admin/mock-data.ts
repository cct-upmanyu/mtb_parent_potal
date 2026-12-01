export const staffMembers = [
  { id: 'staff-001', name: 'Anika Rao', role: 'Travel Manager', initials: 'AR', assignedTripIds: ['trip-jpn-2026'] },
  { id: 'staff-002', name: 'Dev Malhotra', role: 'Accounts', initials: 'DM', assignedTripIds: [] },
  { id: 'staff-003', name: 'Mira Nair', role: 'Visa Officer', initials: 'MN', assignedTripIds: [] },
  { id: 'staff-004', name: 'Vikram Shah', role: 'Super Admin', initials: 'VS', assignedTripIds: ['trip-jpn-2026','trip-sgp-2026'] },
]
export const trips = [
  { id: 'trip-jpn-2026', tourId: 'MTB-JPN-2026-041', title: 'Japan Educational Program 2026', destination: 'Tokyo · Kyoto · Osaka', school: 'Greenfield International School', startDate: '2026-10-12', endDate: '2026-10-20', status: 'Completed', enrolled: 24, capacity: 28, readiness: 91, manager: 'Anika Rao', registered: 24, paid: 21, documents: 87, visas: 22 },
  { id: 'trip-sgp-2026', tourId: 'MTB-SGP-2026-018', title: 'Singapore Discovery Program 2026', destination: 'Singapore', school: 'Westbridge Academy', startDate: '2026-12-04', endDate: '2026-12-09', status: 'Open', enrolled: 18, capacity: 24, readiness: 63, manager: 'Anika Rao', registered: 18, paid: 14, documents: 61, visas: 8 },
  { id: 'trip-uk-2027', tourId: 'MTB-UK-2027-003', title: 'London STEM & Culture 2027', destination: 'London · Oxford', school: 'Horizon Public School', startDate: '2027-04-06', endDate: '2027-04-14', status: 'Draft', enrolled: 0, capacity: 30, readiness: 12, manager: 'Unassigned', registered: 0, paid: 0, documents: 0, visas: 0 },
]
export const students = [
  { id: 'stu-001', name: 'Aarav Sharma', initials: 'AS', className: '9-A', school: 'Greenfield International', trip: 'Japan Program 2026', tripId: 'trip-jpn-2026', parent: 'Priya S. · +91 98••••4821', payment: 'Overdue', documents: '6 / 8', visa: 'Processing', readiness: 68, flags: ['Re-upload needed'], updated: '2026-11-24' },
  { id: 'stu-002', name: 'Ananya Sharma', initials: 'AS', className: '7-B', school: 'Greenfield International', trip: 'Japan Program 2026', tripId: 'trip-jpn-2026', parent: 'Priya S. · +91 98••••4821', payment: 'Not started', documents: '0 / 8', visa: 'Documents pending', readiness: 12, flags: ['Registration incomplete'], updated: '2026-11-21' },
  { id: 'stu-003', name: 'Ishaan Kapoor', initials: 'IK', className: '8-C', school: 'Westbridge Academy', trip: 'Singapore 2026', tripId: 'trip-sgp-2026', parent: 'Rohan K. · +91 97••••1264', payment: 'Paid', documents: '7 / 8', visa: 'Biometrics scheduled', readiness: 82, flags: ['Appointment in 4 days'], updated: '2026-11-24' },
  { id: 'stu-004', name: 'Meera Iyer', initials: 'MI', className: '9-B', school: 'Westbridge Academy', trip: 'Singapore 2026', tripId: 'trip-sgp-2026', parent: 'Kavya I. · +91 96••••7103', payment: 'Paid', documents: '8 / 8', visa: 'Approved', readiness: 100, flags: [], updated: '2026-11-22' },
  { id: 'stu-005', name: 'Kabir Patel', initials: 'KP', className: '8-A', school: 'Greenfield International', trip: 'Japan Program 2026', tripId: 'trip-jpn-2026', parent: 'Neha P. · +91 99••••4500', payment: 'Paid', documents: '5 / 8', visa: 'Application filed', readiness: 57, flags: ['Passport expiry risk'], updated: '2026-11-19' },
]
export const paymentRows = [
  { id: 'PAY-2026-1840', student: 'Aarav Sharma', trip: 'Japan Program', amount: 25000, mode: '—', status: 'Overdue', date: '2026-08-15', gatewayId: '—', reconciled: '—' },
  { id: 'PAY-2026-1839', student: 'Meera Iyer', trip: 'Singapore 2026', amount: 50000, mode: 'UPI', status: 'Captured', date: '2026-11-22', gatewayId: 'pay_RzQm8v2', reconciled: 'Matched' },
  { id: 'PAY-2026-1838', student: 'Ishaan Kapoor', trip: 'Singapore 2026', amount: 25000, mode: 'Bank transfer', status: 'Captured', date: '2026-11-20', gatewayId: 'OFFLINE-1129', reconciled: 'Pending' },
  { id: 'PAY-2026-1837', student: 'Kabir Patel', trip: 'Japan Program', amount: 25000, mode: 'Card', status: 'Captured', date: '2026-11-18', gatewayId: 'pay_RzQm7a1', reconciled: 'Matched' },
  { id: 'PAY-2026-1836', student: 'Aarav Sharma', trip: 'Japan Program', amount: 25000, mode: 'UPI', status: 'Captured', date: '2026-07-14', gatewayId: 'pay_RzQm4c9', reconciled: 'Matched' },
]
export const documentQueue = [
  { id: 'doc-701', student: 'Kabir Patel', studentId: 'stu-005', type: 'Passport', status: 'Under review', submitted: '2026-11-22', waitDays: 3, trip: 'Japan Program', note: 'Passport validity may fall short of the required six months.' },
  { id: 'doc-702', student: 'Ishaan Kapoor', studentId: 'stu-003', type: 'Visa application form', status: 'Under review', submitted: '2026-11-23', waitDays: 2, trip: 'Singapore 2026', note: 'Name spelling needs confirmation against passport.' },
  { id: 'doc-703', student: 'Aarav Sharma', studentId: 'stu-001', type: 'Travel insurance', status: 'Rejected', submitted: '2026-11-20', waitDays: 5, trip: 'Japan Program', note: 'Coverage dates are missing from the uploaded policy.' },
]
export const visaRows = [
  { id: 'stu-003', student: 'Ishaan Kapoor', trip: 'Singapore 2026', stage: 'Biometrics scheduled', appointment: '2026-11-29 09:30', venue: 'VFS Bengaluru', filingRef: 'SGP-26-0184' },
  { id: 'stu-001', student: 'Aarav Sharma', trip: 'Japan Program', stage: 'Processing', appointment: '—', venue: 'Consulate review', filingRef: 'JPN-26-0092' },
  { id: 'stu-005', student: 'Kabir Patel', trip: 'Japan Program', stage: 'Documents pending', appointment: '—', venue: '—', filingRef: '—' },
  { id: 'stu-004', student: 'Meera Iyer', trip: 'Singapore 2026', stage: 'Approved', appointment: '—', venue: '—', filingRef: 'SGP-26-0156' },
]
export const attention = [
  { type: 'payment', title: 'Installment overdue', detail: 'Aarav Sharma · Japan Program · ₹25,000', age: '102 days', href: '/admin/payments' },
  { type: 'document', title: 'Document review waiting', detail: 'Kabir Patel · Passport · Japan Program', age: '3 days', href: '/admin/documents' },
  { type: 'visa', title: 'Biometrics appointment soon', detail: 'Ishaan Kapoor · 29 Nov · VFS Bengaluru', age: '4 days', href: '/admin/visa' },
  { type: 'document', title: 'Rejected document needs follow-up', detail: 'Aarav Sharma · Travel insurance', age: '5 days', href: '/admin/documents' },
]
export const auditEvents = [
  { id: 'AUD-0981', actor: 'Anika Rao', role: 'Travel Manager', action: 'document.reviewed', entity: 'doc-701 · Kabir Patel', time: 'Today · 10:42 AM', outcome: 'Review requested' },
  { id: 'AUD-0980', actor: 'Dev Malhotra', role: 'Accounts', action: 'payment.reconciled', entity: 'PAY-2026-1839', time: 'Today · 9:18 AM', outcome: 'Matched' },
  { id: 'AUD-0979', actor: 'Mira Nair', role: 'Visa Officer', action: 'visa.stage_updated', entity: 'Ishaan Kapoor', time: 'Yesterday · 4:06 PM', outcome: 'Biometrics scheduled' },
  { id: 'AUD-0978', actor: 'Anika Rao', role: 'Travel Manager', action: 'trip.update_posted', entity: 'MTB-SGP-2026-018', time: 'Yesterday · 2:32 PM', outcome: 'Published' },
]
