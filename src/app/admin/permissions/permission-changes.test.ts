import { expect, it } from 'vitest'
import { PermissionCategory, Role } from '@orm'
import {
  filterPermissions,
  groupPermissions,
  isAllowed,
  type MatrixPermission,
  toggleChange,
} from './permission-changes'

const deleteGames: MatrixPermission = {
  id: 'delete-games',
  key: 'delete_games',
  label: 'Delete games',
  description: null,
  category: PermissionCategory.CONTENT,
  isSystem: true,
  roles: {
    [Role.USER]: false,
    [Role.AUTHOR]: false,
    [Role.DEVELOPER]: false,
    [Role.MODERATOR]: false,
    [Role.ADMIN]: true,
    [Role.SUPER_ADMIN]: true,
  },
}
const viewLogs: MatrixPermission = {
  ...deleteGames,
  id: 'view-logs',
  key: 'view_logs',
  label: 'View logs',
  category: PermissionCategory.SYSTEM,
}

it('keeps a switch as a change until it is switched back', () => {
  const changed = toggleChange(new Map(), deleteGames, Role.MODERATOR)
  expect(isAllowed(changed, deleteGames, Role.MODERATOR)).toBe(true)
  expect([...changed.values()]).toEqual([
    {
      role: Role.MODERATOR,
      permissionId: 'delete-games',
      label: 'Delete games',
      isAllowed: true,
    },
  ])
  expect(toggleChange(changed, deleteGames, Role.MODERATOR).size).toBe(0)
})

it('finds permissions by name, key and group', () => {
  const all = [deleteGames, viewLogs]
  expect(filterPermissions(all, { search: 'GAMES', group: null })).toEqual([deleteGames])
  expect(filterPermissions(all, { search: 'view_', group: null })).toEqual([viewLogs])
  expect(filterPermissions(all, { search: '', group: PermissionCategory.SYSTEM })).toEqual([
    viewLogs,
  ])
})

it('leaves out groups without permissions', () => {
  expect(groupPermissions([viewLogs])).toEqual([{ name: 'System', permissions: [viewLogs] }])
})
