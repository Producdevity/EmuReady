import { describe, expect, it } from 'vitest'
import { Role } from '@orm/client'
import { bypassesSettingVisibility } from './setting-visibility.policy'

describe('bypassesSettingVisibility', () => {
  it('lets the owner through', () => {
    expect(bypassesSettingVisibility('u1', { requestingUserId: 'u1' })).toBe(true)
  })

  it('lets moderators and above through', () => {
    expect(bypassesSettingVisibility('u1', { requestingUserRole: Role.MODERATOR })).toBe(true)
    expect(bypassesSettingVisibility('u1', { requestingUserRole: Role.ADMIN })).toBe(true)
  })

  it('leaves other viewers to the owner setting', () => {
    expect(bypassesSettingVisibility('u1', undefined)).toBe(false)
    expect(bypassesSettingVisibility('u1', { requestingUserId: 'u2' })).toBe(false)
    expect(
      bypassesSettingVisibility('u1', { requestingUserId: 'u2', requestingUserRole: Role.USER }),
    ).toBe(false)
  })
})
