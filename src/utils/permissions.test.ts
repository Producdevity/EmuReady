import { describe, expect, it } from 'vitest'
import { Role } from '@orm'
import { canDeleteComment, canEditComment } from './permissions'

describe.each([
  { action: 'edit', allowed: canEditComment },
  { action: 'delete', allowed: canDeleteComment },
])('who may $action a comment', ({ allowed }) => {
  it('is its author and everyone from moderator up', () => {
    expect(Object.values(Role).filter((role) => allowed(role, 'author', 'reader'))).toEqual(
      expect.arrayContaining([Role.MODERATOR, Role.ADMIN, Role.SUPER_ADMIN]),
    )
    for (const role of [Role.USER, Role.AUTHOR, Role.DEVELOPER, undefined]) {
      expect(allowed(role, 'author', 'author'), role).toBe(true)
      expect(allowed(role, 'author', 'reader'), role).toBe(false)
    }
  })

  it('is nobody without a signed-in user', () => {
    expect(allowed(undefined, undefined, undefined)).toBe(false)
  })
})
