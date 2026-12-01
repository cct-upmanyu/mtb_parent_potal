import { format, formatDistanceStrict, isValid, parseISO } from 'date-fns'

export const inr = (value: number) => `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(value)}`
export const shortDate = (value: string | Date) => {
  const date = typeof value === 'string' ? parseISO(value) : value
  return isValid(date) ? format(date, 'd MMM yyyy') : 'Date unavailable'
}
export const dateRange = (from: string, to: string) => `${shortDate(from)} – ${shortDate(to)}`
export const pluralize = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`
export const relativeTime = (value: string | Date, now = new Date()) => {
  const date = typeof value === 'string' ? parseISO(value) : value
  return isValid(date) ? formatDistanceStrict(date, now, { addSuffix: true, roundingMethod: 'round' }) : 'Time unavailable'
}
export const daysLeft = (value: string, now = new Date()) => {
  const departure = parseISO(value)
  if (!isValid(departure)) return 0
  return Math.max(0, Math.ceil((departure.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86400000))
}
