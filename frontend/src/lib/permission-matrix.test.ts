import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'
import { can, PERMISSIONS, ROLES } from './permission-matrix'

const require = createRequire(import.meta.url)
const serverPolicy = require('../../../functions/backend/src/auth/permissions.js') as { ROLES: string[]; PERMISSIONS: unknown }

describe('role policy mirror', () => {
  it('stays identical to the server permission matrix', () => {
    expect([...ROLES]).toEqual(serverPolicy.ROLES)
    expect(PERMISSIONS).toEqual(serverPolicy.PERMISSIONS)
  })
  it('keeps finance, medical and audit roles isolated', () => {
    expect(can('create','payments','Travel Manager')).toBe(false)
    expect(can('read','medical','Accounts')).toBe(false)
    expect(can('read','payments','Visa Officer')).toBe(false)
    expect(can('read','audit','Super Admin')).toBe(true)
    expect(can('read','audit','Travel Manager')).toBe(false)
  })
})
