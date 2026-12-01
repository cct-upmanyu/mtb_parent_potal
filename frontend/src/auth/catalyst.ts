import { authLog, reportAuthError } from './diagnostics'

const SESSION_KEY = 'mtb-portal-session'
const functionBase = (import.meta.env.VITE_CATALYST_FUNCTION_URL || '/server/backend').replace(/\/$/, '')

export type PortalRole = 'Parent' | 'Guide' | 'Super Admin' | 'Travel Manager' | 'Accounts' | 'Visa Officer'
export type PortalProfile = { id?: string; full_name: string; email: string; user_role: PortalRole; account_status: 'Active' | 'Inactive' | 'Pending'; last_login: string | null }
export type RoleCheck = { role: PortalRole; account_status: 'Active'; allowed: true; redirect: string }
export class PortalAuthError extends Error {
  constructor(message: string, readonly status: number, readonly code: string) { super(message); this.name = 'PortalAuthError' }
}
export function getPortalSession() { return sessionStorage.getItem(SESSION_KEY) || '' }
export function setPortalSession(token: string) { sessionStorage.setItem(SESSION_KEY, token) }
export function clearPortalSession() { sessionStorage.removeItem(SESSION_KEY) }

export function friendlyAuthMessage(reason: unknown): string {
  if (reason instanceof PortalAuthError) {
    if (reason.code === 'INVALID_CREDENTIALS') return 'That email and password combination was not recognized.'
    if (reason.code === 'ACCOUNT_PENDING') return 'Your account is waiting for approval. Contact MyTravelBox support.'
    if (reason.code === 'ACCOUNT_INACTIVE') return 'Your account is inactive. Contact MyTravelBox support.'
    if (reason.code === 'AUTH_REQUIRED') return 'You are signed out. Please sign in to continue.'
    if (reason.code === 'ACCOUNT_NOT_FOUND' || reason.code === 'PORTAL_PROFILE_NOT_FOUND') return 'We could not find a Parent or Guide portal profile linked to this sign-in. Contact MyTravelBox support.'
    if (reason.code === 'ROLE_MISMATCH') return 'This account is set up for a different portal. Contact MyTravelBox support.'
    if (reason.status === 403) return reason.message
  }
  const detail = reason instanceof Error ? reason.message : String(reason || '')
  if (reason instanceof TypeError || /failed to fetch|network|cors/i.test(detail)) return "We couldn't connect to the sign-in service. Please try again, or contact MyTravelBox support."
  return "We couldn't verify your portal access. Please try again, or contact MyTravelBox support."
}

export async function backendFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const url = `${functionBase}${path.startsWith('/') ? path : `/${path}`}`
  const headers = new Headers(init.headers)
  const token = getPortalSession()
  if (token) headers.set('X-Portal-Session', token)
  try {
    const response = await fetch(url, { ...init, headers, credentials: 'omit' })
    if (path.endsWith('/check-role')) authLog(response.ok ? 'info' : 'warn', 'check-role response received', { url, status: response.status })
    return response
  } catch (error) {
    reportAuthError(path.endsWith('/check-role') ? 'check-role network request' : 'Portal backend request', error)
    throw error
  }
}

export async function portalRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await backendFetch(path, { ...init, headers: { ...(init?.headers || {}), ...(init?.body ? { 'Content-Type': 'application/json' } : {}) } })
  const rawBody = await response.text()
  let payload: any = null
  try { payload = rawBody ? JSON.parse(rawBody) : null } catch (error) {
    reportAuthError(`${path} response JSON parsing`, error)
    throw new PortalAuthError('The portal service returned an unreadable response.', response.status, 'INVALID_RESPONSE')
  }
  if (!response.ok || payload?.success !== true) {
    const code = payload?.error?.code || payload?.data?.error_code || 'REQUEST_FAILED'
    const message = payload?.error?.message || payload?.data?.message || 'Could not verify your portal access.'
    throw new PortalAuthError(message, response.status, code)
  }
  return payload.data as T
}
