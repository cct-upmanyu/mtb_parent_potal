import { useEffect, type ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import type { PortalRole } from './catalyst'
import { authLog } from './diagnostics'

export function ProtectedPortal({ role, children }: { role: PortalRole | PortalRole[]; children: ReactNode }) {
  const auth = useAuth()
  const location = useLocation()
  const allowedRoles = Array.isArray(role) ? role : [role]
  useEffect(() => {
    if (auth.status === 'anonymous') authLog('info', 'Route decision', { to: '/login', why: 'protected route has no authenticated session', from: location.pathname })
    else if (auth.status === 'authenticated' && auth.role && !allowedRoles.includes(auth.role)) {
      authLog('info', 'Route decision', { to: auth.redirect || (auth.role === 'Guide' ? '/guide' : auth.role === 'Parent' ? '/app' : '/admin'), why: `verified role ${auth.role} does not match route role ${allowedRoles.join(', ')}` })
    }
  }, [auth.status, auth.role, auth.redirect, location.pathname, allowedRoles.join('|')])

  if (auth.status === 'checking') return <main className="page-wrap" aria-busy="true"><div className="state-card"><p>Checking your account…</p></div></main>
  if (auth.status === 'anonymous') return <Navigate to="/login" state={{ from: location.pathname }} replace />
  if (auth.status === 'pending' || auth.status === 'inactive') return <AccountNotice message={auth.error} retry={auth.reload} />
  if (auth.status !== 'authenticated') return <AccountNotice message={auth.error || 'We could not verify your portal access.'} retry={auth.reload} />
  if (!auth.role || !allowedRoles.includes(auth.role)) return <Navigate to={auth.redirect || (auth.role === 'Guide' ? '/guide' : auth.role === 'Parent' ? '/app' : '/admin')} replace />
  return children
}

function AccountNotice({ message, retry }: { message: string; retry?: () => Promise<void> }) {
  return <main className="page-wrap"><section className="state-card" role="alert"><h1>Portal access unavailable</h1><p>{message}</p>{retry && <button className="button button-primary" onClick={() => void retry()}>Try again</button>}</section></main>
}
