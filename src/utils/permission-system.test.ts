import { describe, expect, it } from 'vitest'
import { Role } from '@orm'
import {
  canModerateUser,
  hasPermission,
  type PermissionKey,
  PERMISSIONS,
  roleIncludesRole,
} from './permission-system'

const LOWEST_TO_HIGHEST = [
  Role.USER,
  Role.AUTHOR,
  Role.DEVELOPER,
  Role.MODERATOR,
  Role.ADMIN,
  Role.SUPER_ADMIN,
]

describe('hasPermission', () => {
  it('accepts only a permission from the list', () => {
    const permissions: PermissionKey[] = [PERMISSIONS.CREATE_LISTING]
    expect(hasPermission(permissions, PERMISSIONS.CREATE_LISTING)).toBe(true)
    expect(hasPermission(permissions, PERMISSIONS.MANAGE_USERS)).toBe(false)
  })

  it.each([null, undefined, []])('refuses without permissions (%j)', (permissions) => {
    expect(hasPermission(permissions, PERMISSIONS.CREATE_LISTING)).toBe(false)
  })
})

describe('roleIncludesRole', () => {
  it.each(LOWEST_TO_HIGHEST.map((role, index) => ({ role, index })))(
    '$role includes itself and every lower role',
    ({ role, index }) => {
      const included = LOWEST_TO_HIGHEST.filter((other) => roleIncludesRole(role, other))
      expect(included).toEqual(LOWEST_TO_HIGHEST.slice(0, index + 1))
    },
  )

  it.each([null, undefined])('refuses without a role (%s)', (role) => {
    expect(roleIncludesRole(role, Role.USER)).toBe(false)
  })
})

describe('canModerateUser', () => {
  it.each([
    { actor: Role.MODERATOR, moderated: [Role.USER, Role.AUTHOR, Role.DEVELOPER] },
    { actor: Role.ADMIN, moderated: [Role.USER, Role.AUTHOR, Role.DEVELOPER, Role.MODERATOR] },
    { actor: Role.SUPER_ADMIN, moderated: LOWEST_TO_HIGHEST },
    { actor: Role.USER, moderated: [] },
    { actor: Role.AUTHOR, moderated: [] },
    { actor: Role.DEVELOPER, moderated: [] },
    { actor: null, moderated: [] },
    { actor: undefined, moderated: [] },
  ])('lets $actor moderate $moderated', ({ actor, moderated }) => {
    expect(LOWEST_TO_HIGHEST.filter((target) => canModerateUser(actor, target))).toEqual(moderated)
  })
})

it('gives every permission its own value', () => {
  const values = Object.values(PERMISSIONS)
  expect(new Set(values).size).toBe(values.length)
})
