import { describe, expect, it } from 'vitest'
import { journeyProgress, lockJourneySteps, passportValidAtReturn, selectNextAction, tripPhase, type JourneyStep, type NextAction } from './journey'
import { dashboardFor, steps, actions } from '../mocks/seed'
import sharedJourneyFixtures from '../../../shared/journey-fixtures.json'

describe('journey logic', () => {
  it('counts only completed steps', () => expect(journeyProgress(steps)).toEqual({ done:2,total:6,percent:33 }))
  it('locks later journey steps until the previous step is complete', () => {
    const result=lockJourneySteps(steps)
    expect(result[0].status).toBe('Completed')
    expect(result[2].status).toBe('Action required')
    expect(result[3].status).toBe('Locked')
  })
  it('prioritizes overdue payments before document tasks', () => expect(selectNextAction(actions).kind).toBe('overdue-payment'))
  it('matches backend journey helpers against shared rule fixtures', () => {
    for (const fixture of sharedJourneyFixtures) {
      if (fixture.actions) expect(selectNextAction(fixture.actions as NextAction[]).kind).toBe(fixture.selected)
      if (fixture.steps) expect(lockJourneySteps(fixture.steps as JourneyStep[]).map(step => step.status)).toEqual(fixture.expectedStatuses)
    }
  })
  it('shows completed trips after the return date, never zero-day in progress', () => {
    expect(tripPhase('2026-10-12','2026-10-20',new Date('2026-11-25T12:00:00'))).toBe('completed')
    expect(tripPhase('2027-10-12','2027-10-20',new Date('2027-10-15T12:00:00'))).toBe('in progress')
    expect(tripPhase('2027-10-12','2027-10-20',new Date('2027-09-15T12:00:00'))).toBe('upcoming')
  })
  it('passport must remain valid for six months after return', () => {
    expect(passportValidAtReturn('2027-04-20','2026-10-20')).toBe(true)
    expect(passportValidAtReturn('2027-04-19','2026-10-20')).toBe(false)
  })
  it('handles an empty journey', () => {
    const empty:JourneyStep[]=[]
    expect(journeyProgress(empty)).toEqual({done:0,total:0,percent:0})
  })
  it('keeps each child’s progress and balance independent', () => {
    const ananya=dashboardFor('stu-002')
    expect(ananya.student.name).toBe('Ananya Sharma')
    expect(ananya.balance.paid).toBe(0)
    expect(ananya.steps[0].status).toBe('Action required')
    expect(ananya.liveUpdate).toBeNull()
  })
})
