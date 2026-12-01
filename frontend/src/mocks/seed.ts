import type { JourneyStep, NextAction } from '../lib/journey'
import { istDateOffset } from '../lib/tripPhase'

export const children = [
  { id: 'stu-001', name: 'Aarav Sharma', initials: 'AS', className: 'Class 9-A' },
  { id: 'stu-002', name: 'Ananya Sharma', initials: 'AS', className: 'Class 7-B' },
]
export const trip = { title: 'Japan Educational Program 2026', tourId: 'MTB-JPN-2026-041', destination: 'Tokyo & Kyoto, Japan', startDate: istDateOffset(-1), endDate: istDateOffset(7), school: 'Greenfield International School' }
export const steps: JourneyStep[] = [
  { name: 'Registration', status: 'Completed', description: 'Aarav’s place on this journey is confirmed.' },
  { name: 'Consent & Details', status: 'Completed', description: 'Family details and travel consent received.' },
  { name: 'Payments', status: 'Action required', description: 'Installment 3 · Visa Stage is overdue.' },
  { name: 'Travel Documents', status: 'Re-upload required', description: '1 document needs re-upload.' },
  { name: 'Visa', status: 'Locked', description: 'Complete payments to unlock visa processing.' },
  { name: 'Travel Ready', status: 'Locked', description: 'We’ll let you know when everything is ready.' },
]
export const actions: NextAction[] = [
  { kind: 'overdue-payment', title: 'Pay Installment 3 · Visa Stage', detail: 'Overdue since 15 Aug 2026', amount: 25000, dueDate: '2026-08-15' },
  { kind: 'rejected-document', title: 'Re-upload passport scan', detail: 'The passport photo page was unclear.' },
  { kind: 'missing-document', title: 'Upload visa application form', detail: 'The visa form is needed to begin processing.' },
  { kind: 'upcoming-payment', title: 'Installment 4 · Final Balance', detail: 'Due 15 Sep 2027', amount: 25000, dueDate: '2027-09-15' },
  { kind: 'visa-task', title: 'Review visa appointment details', detail: 'Appointment details will appear when your application is filed.' },
]
const readySteps: JourneyStep[] = steps.map(step=>({ ...step, status:'Completed', description:step.name==='Payments'?'All trip payments are complete.':step.name==='Travel Documents'?'Travel documents are approved.':step.description }))
export const dashboard = {
  student: children[0], trip, liveUpdate: null, steps:readySteps,
  actions:[], balance: { total: 120000, paid: 120000, remaining: 0 },
}
export function dashboardFor(studentId: string) {
  const student = children.find(child => child.id === studentId) ?? children[0]
  if (student.id === children[0].id) return { ...dashboard, student }
  return {
    ...dashboard,
    student,
    liveUpdate: null,
    steps: [
      { name: 'Registration', status: 'Action required' as const, description: 'Complete the registration details to reserve Ananya’s place.' },
      { name: 'Consent & Details', status: 'Locked' as const, description: 'Complete registration to unlock this step.' },
      { name: 'Payments', status: 'Locked' as const, description: 'Complete the previous step to unlock payments.' },
      { name: 'Travel Documents', status: 'Locked' as const, description: 'Complete payments to unlock document uploads.' },
      { name: 'Visa', status: 'Locked' as const, description: 'Complete documents to unlock visa processing.' },
      { name: 'Travel Ready', status: 'Locked' as const, description: 'Complete the previous step to unlock travel readiness.' },
    ],
    actions: [{ kind: 'missing-document' as const, title: 'Complete registration', detail: 'Add Ananya’s details to get started.' }],
    balance: { total: 120000, paid: 0, remaining: 120000 },
  }
}
export const installments = [
  { id: 'TXN-MTB-001', name: 'Registration', stage: 'Seat confirmation', due: '2026-06-15', amount: 20000, status: 'Paid', paidOn: '2026-06-12', mode: 'UPI' },
  { id: 'TXN-MTB-002', name: 'Installment 2', stage: 'Pre-departure', due: '2026-07-15', amount: 50000, status: 'Paid', paidOn: '2026-07-14', mode: 'Net banking' },
  { id: 'TXN-MTB-003', name: 'Installment 3', stage: 'Visa Stage', due: '2026-08-15', amount: 25000, status: 'Paid', paidOn: '2026-08-14', mode: 'UPI' },
  { id: 'TXN-MTB-004', name: 'Installment 4', stage: 'Final balance', due: '2026-09-15', amount: 25000, status: 'Paid', paidOn: '2026-09-14', mode: 'UPI' },
]
export const documents = [
  { name: 'Passport', group: 'Identity', status: 'Approved', hint: 'Photo page, valid for at least 6 months after return.', expiry: '2028-04-10' },
  { name: 'Passport photograph', group: 'Identity', status: 'Approved', hint: 'Recent colour photograph with a plain background.' },
  { name: 'Visa application form', group: 'Visa', status: 'Missing', hint: 'Complete all required fields before uploading.' },
  { name: 'Parent consent form', group: 'Consent', status: 'Approved', hint: 'Signed by a parent or legal guardian.' },
  { name: 'Medical information', group: 'Medical', status: 'Under review', hint: 'Include allergies and current medication.' },
  { name: 'Travel insurance', group: 'Other', status: 'Rejected', hint: 'Please upload the full policy schedule.', reason: 'The uploaded file does not show the coverage dates.' },
  { name: 'School NOC', group: 'Other', status: 'Missing', hint: 'Use the school letterhead template.' },
  { name: 'Parent ID', group: 'Identity', status: 'Approved', hint: 'Government-issued photo ID.' },
]
export const gallery = [
  ['Tokyo', 'Day 1', 'Arriving in Tokyo', 'photo-1540959733332-eab4deabeeaf'], ['Tokyo', 'Day 1', 'Shibuya crossing', 'photo-1542051841857-5f90071e7989'], ['Kyoto', 'Day 3', 'Fushimi Inari, Kyoto', 'photo-1478436127897-769e1b3f0f36'], ['Kyoto', 'Day 3', 'Bamboo grove walk', 'photo-1470252649378-9c29740c9fa8'], ['Kyoto', 'Day 4', 'Traditional temple visit', 'photo-1493976040374-85c8e12f0c0e'], ['Osaka', 'Day 6', 'Osaka street food tour', 'photo-1503899036084-c55cdd92da26'], ['Fuji', 'Day 7', 'Mount Fuji viewpoint', 'photo-1490806843957-31f4c9a91c65'], ['Tokyo', 'Day 5', 'Cultural workshop', 'photo-1528360983277-13d401cdc186'],
  ['Singapore', 'Day 1', 'Marina Bay skyline', 'photo-1525625293386-3f8f99389edd'], ['Singapore', 'Day 2', 'Gardens by the Bay', 'photo-1508964942454-1a56651d54ac'], ['Singapore', 'Day 3', 'Sentosa Island day', 'photo-1525625293386-3f8f99389edd'], ['Singapore', 'Day 4', 'Universal Studios', 'photo-1519567241046-7f570eee3ce6'], ['Singapore', 'Day 5', 'Chinatown heritage walk', 'photo-1565967511849-76a60a516170'], ['Singapore', 'Day 5', 'Group at Merlion Park', 'photo-1525625293386-3f8f99389edd'],
].map(([location, day, caption, photo], index) => ({ id: `gallery-${index}`, trip: index < 8 ? 'Japan Educational Program 2026' : 'Singapore Discovery Program 2026', location, day, caption, image: `https://images.unsplash.com/${photo}?auto=format&fit=crop&w=960&q=82` }))
export const notifications = [
  { id: 'n1', type: 'payment', title: 'Installment 3 is overdue', text: 'Please complete your Visa Stage payment to keep the application moving.', time: 'Today · 9:15 AM', unread: true },
  { id: 'n2', type: 'document', title: 'Document needs your attention', text: 'Your travel insurance document was returned with a note.', time: 'Yesterday · 4:30 PM', unread: true },
  { id: 'n3', type: 'trip', title: 'Aarav’s journey is complete', text: 'Thank you for travelling with MyTravelBox.', time: '20 Oct 2026', unread: false },
]
export const faq = [
  ['Payments', 'How can I pay an installment?', 'Open Payments and select Pay now beside the installment. You’ll receive a receipt once payment is confirmed.'],
  ['Documents & Visa', 'Why was a document returned?', 'Open Documents to see the reviewer’s note, then upload a clear replacement file.'],
  ['Travel', 'Where can I find the trip itinerary?', 'Open The Trip and choose Itinerary for day-by-day plans and important travel details.'],
  ['Registration', 'Can I update my child’s details?', 'Contact our program team and we’ll help you update the travel record.'],
]
