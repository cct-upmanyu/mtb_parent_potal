import { describe, expect, it } from 'vitest'
import { dateRange, daysLeft, inr, pluralize, relativeTime, shortDate } from './format'

describe('format helpers', () => {
  it('formats INR with Indian digit grouping', () => expect(inr(120000)).toBe('₹1,20,000'))
  it('formats date and date ranges', () => {
    expect(shortDate('2026-10-12')).toBe('12 Oct 2026')
    expect(dateRange('2026-10-12','2026-10-20')).toBe('12 Oct 2026 – 20 Oct 2026')
  })
  it('pluralizes day correctly', () => {
    expect(pluralize(1,'day')).toBe('1 day')
    expect(pluralize(44,'day')).toBe('44 days')
  })
  it('derives countdown without a negative value', () => {
    expect(daysLeft('2027-01-03',new Date('2027-01-01T12:00:00'))).toBe(2)
    expect(daysLeft('2026-12-31',new Date('2027-01-01T12:00:00'))).toBe(0)
  })
  it('uses a correct relative-time suffix', () => expect(relativeTime('2026-10-15T11:59:00Z',new Date('2026-10-15T12:00:00Z'))).toBe('1 minute ago'))
})
