import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { clearPortalSession, friendlyAuthMessage, portalRequest, PortalAuthError, setPortalSession, type PortalProfile, type PortalRole, type RoleCheck } from './catalyst'
import { authLog, reportAuthError } from './diagnostics'

type AuthStatus = 'checking' | 'anonymous' | 'authenticated' | 'pending' | 'inactive' | 'denied' | 'error'
type AuthValue = {
  status: AuthStatus; profile: PortalProfile | null; role: PortalRole | null; redirect: string | null; error: string; statusLine: string
  retry: () => Promise<void>; login: (email: string, password: string) => Promise<void>; logout: () => Promise<void>; reload: () => Promise<void>
}
const AuthContext = createContext<AuthValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('checking')
  const [profile, setProfile] = useState<PortalProfile | null>(null)
  const [redirect, setRedirect] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [statusLine, setStatusLine] = useState('Checking session...')

  const reload = useCallback(async () => {
    setStatus('checking'); setError(''); setStatusLine('Checking session...')
    if (!sessionStorage.getItem('mtb-portal-session')) { setProfile(null); setRedirect(null); setStatus('anonymous'); setStatusLine(''); return }
    try {
      const roleCheck = await portalRequest<RoleCheck>('/check-role')
      const currentProfile = await portalRequest<PortalProfile>('/user-profile')
      setProfile(currentProfile); setRedirect(roleCheck.redirect); setStatus('authenticated'); setStatusLine('')
      authLog('info', 'App session verified', { role: roleCheck.role, redirect: roleCheck.redirect })
    } catch (reason) {
      setProfile(null); setRedirect(null)
      if (reason instanceof PortalAuthError && reason.status === 401) clearPortalSession()
      if (reason instanceof PortalAuthError && reason.code === 'ACCOUNT_PENDING') setStatus('pending')
      else if (reason instanceof PortalAuthError && reason.code === 'ACCOUNT_INACTIVE') setStatus('inactive')
      else if (reason instanceof PortalAuthError && reason.status === 403) setStatus('denied')
      else if (reason instanceof PortalAuthError && reason.status === 401) setStatus('anonymous')
      else setStatus('error')
      setError(friendlyAuthMessage(reason)); setStatusLine(reason instanceof PortalAuthError ? `Portal check: ${reason.status} ${reason.code}` : 'Portal check failed. Check your connection and try again.')
      reportAuthError('Portal session check', reason)
    }
  }, [])
  useEffect(() => { void reload() }, [reload])

  const login = useCallback(async (email: string, password: string) => {
    setError(''); setStatusLine('Signing in...')
    try {
      const result = await portalRequest<{ token: string; role: PortalRole; redirect: string; profile: PortalProfile }>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) })
      setPortalSession(result.token)
      const roleCheck = await portalRequest<RoleCheck>('/check-role')
      const currentProfile = await portalRequest<PortalProfile>('/user-profile')
      setProfile(currentProfile); setRedirect(roleCheck.redirect); setStatus('authenticated'); setStatusLine('')
      authLog('info', 'Custom portal sign-in succeeded', { role: result.role, redirect: result.redirect })
    } catch (reason) {
      clearPortalSession(); setProfile(null); setRedirect(null)
      if (reason instanceof PortalAuthError && reason.code === 'ACCOUNT_PENDING') setStatus('pending')
      else if (reason instanceof PortalAuthError && reason.code === 'ACCOUNT_INACTIVE') setStatus('inactive')
      else if (reason instanceof PortalAuthError && reason.status === 403) setStatus('denied')
      else setStatus('anonymous')
      setError(friendlyAuthMessage(reason)); setStatusLine('')
      reportAuthError('Custom portal sign-in', reason)
      throw reason
    }
  }, [])
  const logout = useCallback(async () => {
    try { await portalRequest('/auth/logout', { method: 'POST' }) }
    catch (reason) { reportAuthError('Portal sign-out', reason) }
    finally { clearPortalSession(); setProfile(null); setRedirect(null); setStatus('anonymous'); setStatusLine('') }
  }, [])
  const retry = useCallback(() => reload(), [reload])
  const value = useMemo<AuthValue>(() => ({ status, profile, role: profile?.user_role ?? null, redirect, error, statusLine, login, logout, reload, retry }), [status, profile, redirect, error, statusLine, login, logout, reload, retry])
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
export function useAuth(): AuthValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider.')
  return value
}
