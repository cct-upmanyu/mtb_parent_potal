import { describe, expect, it } from 'vitest'
import { LedgerSchema, ReviewQueueSchema, RosterSchema, VisaQueueSchema } from './api'

describe('admin Data Store response schemas', () => {
  it('accepts the documented roster, ledger and review projections', () => {
    expect(RosterSchema.parse([{ id: 'stu-001', name: 'Aarav', initials: 'AS', className: '9-A', school: 'School', trip: 'Japan', tripId: '21', parent: 'Parent · ••••1234', payment: 'Paid', documents: '2 / 3', visa: 'Not configured', readiness: 67, flags: [], updated: '2026-12-01' }])).toHaveLength(1)
    expect(LedgerSchema.parse([{ id: 'PAY-1', student: 'Aarav', trip: 'Japan', amount: 25000, mode: 'UPI', status: 'Captured', date: '2026-12-01', gatewayId: 'GW-1', reconciled: 'Pending' }])).toHaveLength(1)
    expect(ReviewQueueSchema.parse([{ id: '61', student: 'Aarav', studentId: 'stu-001', type: 'Passport', status: 'Under review', submitted: '2026-12-01', waitDays: 0, trip: 'Japan', note: '' }])).toHaveLength(1)
    expect(VisaQueueSchema.parse([])).toEqual([])
  })

  it('rejects malformed money and readiness values', () => {
    expect(LedgerSchema.safeParse([{ id: 'PAY-1', student: 'Aarav', trip: 'Japan', amount: '25000', mode: 'UPI', status: 'Captured', date: '', gatewayId: '', reconciled: 'Pending' }]).success).toBe(false)
    expect(RosterSchema.safeParse([{ id: 'stu-001', name: 'Aarav', initials: 'AS', className: '9-A', school: 'School', trip: 'Japan', tripId: '21', parent: '', payment: 'Paid', documents: '1 / 1', visa: '', readiness: '100', flags: [], updated: '' }]).success).toBe(false)
  })
})
