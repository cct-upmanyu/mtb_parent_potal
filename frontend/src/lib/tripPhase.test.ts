import { describe, expect, it } from 'vitest'
import { getDaysToDeparture, getPostingWindow, getTripPhase, istDate, tripCalendarDaysAt } from './tripPhase'

const trip = { startDate: '2026-11-25', endDate: '2026-12-03' }
describe('trip phase uses IST calendar dates', () => {
  it('covers upcoming, seven-day, departure, mid-trip, last day and return', () => {
    expect(getTripPhase(trip, new Date('2026-11-17T12:00:00+05:30'))).toBe('upcoming')
    expect(getTripPhase(trip, new Date('2026-11-18T12:00:00+05:30'))).toBe('departing_soon')
    expect(getTripPhase(trip, new Date('2026-11-25T00:00:00+05:30'))).toBe('in_progress')
    expect(getTripPhase(trip, new Date('2026-11-28T12:00:00+05:30'))).toBe('in_progress')
    expect(getTripPhase(trip, new Date('2026-12-03T23:59:00+05:30'))).toBe('in_progress')
    expect(getTripPhase(trip, new Date('2026-12-04T00:00:00+05:30'))).toBe('completed')
    expect(tripCalendarDaysAt(trip, new Date('2026-11-28T12:00:00+05:30'))).toEqual({ totalDays: 9, dayNumber: 4 })
  })

  it('opens writes exactly 24 hours before departure and closes 48 hours after return', () => {
    expect(getPostingWindow(trip, new Date('2026-11-23T18:29:59.999Z'))).toBe('opens_at')
    expect(getPostingWindow(trip, new Date('2026-11-23T18:30:00Z'))).toBe('open')
    expect(getPostingWindow(trip, new Date('2026-12-05T18:29:59.999Z'))).toBe('open')
    expect(getPostingWindow(trip, new Date('2026-12-05T18:30:00Z'))).toBe('closed')
    expect(getDaysToDeparture(trip, new Date('2026-11-18T00:00:00+05:30'))).toBe(7)
  })

  it('treats instants around UTC midnight as the correct IST date', () => {
    expect(istDate(new Date('2026-11-24T18:29:59.999Z'))).toBe('2026-11-24')
    expect(istDate(new Date('2026-11-24T18:30:00Z'))).toBe('2026-11-25')
  })
})
