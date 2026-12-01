export type AuthLogLevel = 'info' | 'warn' | 'error'
export type AuthLogEntry = { at: string; level: AuthLogLevel; message: string; details?: string }

const entries: AuthLogEntry[] = []
const subscribers = new Set<(entry: AuthLogEntry) => void>()

export function authLog(level: AuthLogLevel, message: string, details?: unknown): void {
  const safe = (value: unknown, key = ''): unknown => {
    if (/token|authorization|cookie|password/i.test(key) || key === 'code' || key === 'oauth_code') {
      const text = String(value ?? '')
      return text ? `***${text.slice(-4)}` : text
    }
    if (Array.isArray(value)) return value.map(item => safe(item))
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([name, item]) => [name, safe(item, name)]))
    if (typeof value === 'string') return value
      .replace(/(Bearer\s+)[A-Za-z0-9._~-]+/gi, (_match, prefix, token: string) => `${prefix}***${token.slice(-4)}`)
      .replace(/(["']?(?:access_token|refresh_token|token|authorization|cookie|password)["']?\s*[:=]\s*["']?)([^"'\s,&}]+)/gi, (_match, prefix, token: string) => `${prefix}***${token.slice(-4)}`)
    return value
  }
  const entry = { at: new Date().toISOString(), level, message, ...(details === undefined ? {} : { details: JSON.stringify(safe(details)) }) }
  entries.push(entry)
  if (entries.length > 50) entries.splice(0, entries.length - 50)
  const output = `[MTB-AUTH] ${entry.at} ${message}`
  if (level === 'error') console.error(output, entry.details ?? '')
  else if (level === 'warn') console.warn(output, entry.details ?? '')
  else console.info(output, entry.details ?? '')
  subscribers.forEach(subscriber => subscriber(entry))
}

export function authErrorDetails(error: unknown) {
  if (error instanceof Error) return { name: error.name, message: error.message, stack: error.stack }
  return { name: typeof error, message: String(error), stack: undefined }
}

export function reportAuthError(context: string, error: unknown): string {
  const details = authErrorDetails(error)
  authLog('error', `${context} failed`, details)
  return details.message
}

export function getAuthLogs(): AuthLogEntry[] { return [...entries] }

export function subscribeAuthLogs(subscriber: (entry: AuthLogEntry) => void): () => void {
  subscribers.add(subscriber)
  return () => subscribers.delete(subscriber)
}
