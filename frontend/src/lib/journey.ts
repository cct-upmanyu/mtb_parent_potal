export type StepStatus = 'Completed' | 'Action required' | 'Re-upload required' | 'In review' | 'Locked'
import { getTripPhase } from './tripPhase'
export type TripPhase = 'upcoming' | 'in progress' | 'completed'
export type JourneyStep = { name: string; status: StepStatus; description: string }
export type NextAction = { kind: 'overdue-payment' | 'rejected-document' | 'missing-document' | 'upcoming-payment' | 'visa-task' | 'none'; title: string; detail: string; dueDate?: string; amount?: number }
export const tripPhase = (start: string, end: string, now = new Date()): TripPhase => {
  const phase = getTripPhase({ startDate: start, endDate: end }, now)
  return phase === 'completed' ? 'completed' : phase === 'in_progress' ? 'in progress' : 'upcoming'
}
export const journeyProgress = (steps: JourneyStep[]) => {
  const done = steps.filter(step => step.status === 'Completed').length
  return { done, total: steps.length, percent: steps.length ? Math.round(done / steps.length * 100) : 0 }
}
export function lockJourneySteps(steps: JourneyStep[]): JourneyStep[] {
  let canContinue = true
  return steps.map(step => {
    if (!canContinue) return { ...step, status: 'Locked' }
    const next = { ...step }
    if (next.status !== 'Completed') canContinue = false
    return next
  })
}
export function selectNextAction(actions: NextAction[]): NextAction {
  const rank: NextAction['kind'][] = ['overdue-payment', 'rejected-document', 'missing-document', 'upcoming-payment', 'visa-task']
  for (const kind of rank) {
    const match = actions.find(action => action.kind === kind)
    if (match) return match
  }
  return { kind: 'none', title: 'All set', detail: 'Your next milestone is coming up soon.' }
}
export const passportValidAtReturn = (expiry: string, returnDate: string) => {
  const expiryDate = new Date(`${expiry}T00:00:00`)
  const minimum = new Date(`${returnDate}T00:00:00`)
  minimum.setMonth(minimum.getMonth() + 6)
  return Number.isFinite(expiryDate.getTime()) && expiryDate >= minimum
}
