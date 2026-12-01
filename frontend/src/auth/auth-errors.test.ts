import { describe, expect, it } from 'vitest'
import { friendlyAuthMessage, PortalAuthError } from './catalyst'

describe('friendly portal authentication messages', () => {
  it('explains that a 401 requires sign-in', () => {
    expect(friendlyAuthMessage(new PortalAuthError('raw', 401, 'AUTH_REQUIRED'))).toMatch(/signed out/i)
  })

  it('distinguishes Pending, Inactive, and missing portal profiles', () => {
    expect(friendlyAuthMessage(new PortalAuthError('raw', 403, 'ACCOUNT_PENDING'))).toMatch(/waiting for approval/i)
    expect(friendlyAuthMessage(new PortalAuthError('raw', 403, 'ACCOUNT_INACTIVE'))).toMatch(/account is inactive/i)
    expect(friendlyAuthMessage(new PortalAuthError('raw', 403, 'PORTAL_PROFILE_NOT_FOUND'))).toMatch(/could not find.*portal profile/i)
  })

  it('replaces network and CORS details with the requested support message', () => {
    expect(friendlyAuthMessage(new TypeError('Failed to fetch'))).toBe("We couldn't connect to the sign-in service. Please try again, or contact MyTravelBox support.")
  })
})
