export type TripPhase = 'upcoming' | 'departing_soon' | 'in_progress' | 'completed'
export type PostingWindow = 'open' | 'opens_at' | 'closed'
export type TripDates = { startDate: string; endDate: string }

const DAY_MS = 86_400_000
const IST_OFFSET_MS = 330 * 60_000

function dateKey(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : ''
}

function dayNumber(value: string) {
  const key = dateKey(value)
  return key ? Math.floor(Date.parse(`${key}T00:00:00Z`) / DAY_MS) : NaN
}

/** Calendar date at the supplied instant in Asia/Kolkata, independent of host timezone. */
export function istDate(now = new Date()) {
  const shifted = new Date(now.getTime() + IST_OFFSET_MS)
  return shifted.toISOString().slice(0, 10)
}

export function istDateOffset(offset: number, now = new Date()) {
  const base = Date.parse(`${istDate(now)}T00:00:00Z`)
  return new Date(base + offset * DAY_MS).toISOString().slice(0, 10)
}

export function tripCalendarDays(trip: TripDates, now = new Date()) {
  const first = dayNumber(trip.startDate)
  const last = dayNumber(trip.endDate)
  const totalDays = Number.isFinite(first) && Number.isFinite(last) && last >= first ? last - first + 1 : 0
  const today = dayNumber(istDate(now))
  return { totalDays, dayNumber: totalDays ? Math.min(totalDays, Math.max(1, today - first + 1)) : 0 }
}

function postingBounds(trip: TripDates) {
  const first = dayNumber(trip.startDate)
  const last = dayNumber(trip.endDate)
  if (!Number.isFinite(first) || !Number.isFinite(last) || last < first) return null
  // Midnight at the beginning of the trip in IST, minus 24h; end of the last
  // calendar day in IST, plus 48h.
  return { opens: first * DAY_MS - IST_OFFSET_MS - DAY_MS, closes: (last + 1) * DAY_MS - IST_OFFSET_MS + 2 * DAY_MS - 1 }
}

export function getPostingWindow(trip: TripDates, now = new Date()): PostingWindow {
  const bounds = postingBounds(trip)
  if (!bounds) return 'closed'
  return now.getTime() < bounds.opens ? 'opens_at' : now.getTime() <= bounds.closes ? 'open' : 'closed'
}

export function getTripPhase(trip: TripDates, now = new Date()): TripPhase {
  const first = dayNumber(trip.startDate)
  const last = dayNumber(trip.endDate)
  if (!Number.isFinite(first) || !Number.isFinite(last) || last < first) return 'completed'
  const today = dayNumber(istDate(now))
  if (today > last) return 'completed'
  if (today >= first) return 'in_progress'
  return first - today <= 7 ? 'departing_soon' : 'upcoming'
}

export function getDaysToDeparture(trip: TripDates, now = new Date()) {
  const first = dayNumber(trip.startDate)
  return Number.isFinite(first) ? first - dayNumber(istDate(now)) : NaN
}

export function getTripPhaseLabel(trip: TripDates, now = new Date()) {
  const phase = getTripPhase(trip, now)
  const { dayNumber, totalDays } = tripCalendarDaysAt(trip, now)
  if (phase === 'in_progress') return `Day ${dayNumber} of ${totalDays}`
  if (phase === 'completed') return `Ended ${new Date(`${trip.endDate}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`
  const days = getDaysToDeparture(trip, now)
  return days === 0 ? 'Departs today' : `Departs in ${days} ${days === 1 ? 'day' : 'days'}`
}

export function tripCalendarDaysAt(trip: TripDates, now = new Date()) {
  const first = dayNumber(trip.startDate)
  const last = dayNumber(trip.endDate)
  const totalDays = Number.isFinite(first) && Number.isFinite(last) && last >= first ? last - first + 1 : 0
  const today = dayNumber(istDate(now))
  return { totalDays, dayNumber: totalDays ? Math.min(totalDays, Math.max(1, today - first + 1)) : 0 }
}

export function postingWindowMessage(trip: TripDates, now = new Date()) {
  const window = getPostingWindow(trip, now)
  if (window === 'open') return ''
  const start = new Date(`${trip.startDate}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })
  if (window === 'opens_at') return `Updates open 24 hours before departure on ${start}.`
  return `This trip ended on ${new Date(`${trip.endDate}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' })}; updates are closed.`
}
