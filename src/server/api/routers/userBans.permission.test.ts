import { beforeEach, describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm/client'
import { userBansRouter } from './userBans'

vi.unmock('@orm')
vi.unmock('@orm/client')
vi.unmock('@/server/api/trpc')
vi.unmock('@/server/api/root')
const root = vi.hoisted(() => ({
  $transaction: vi.fn(),
  user: { findUnique: vi.fn() },
  userBan: { findFirst: vi.fn(), findUnique: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: root }))

const userId = '00000000-0000-4000-a000-000000000002'
const banId = '00000000-0000-4000-a000-000000000003'

const caller = userBansRouter.createCaller({
  prisma,
  headers: new Headers(),
  session: {
    user: {
      id: '00000000-0000-4000-a000-000000000001',
      name: 'Admin',
      email: 'admin@example.com',
      role: Role.ADMIN,
      permissions: [PERMISSIONS.VIEW_USER_BANS],
      showNsfw: false,
    },
  },
})

beforeEach(() => vi.resetAllMocks())

describe('managing bans without the permission', () => {
  it.each([
    ['create', () => caller.create({ userId, reason: 'Spam' })],
    ['update', () => caller.update({ id: banId, reason: 'Spam' })],
    ['lift', () => caller.lift({ id: banId })],
    ['delete', () => caller.delete({ id: banId })],
  ])('refuses to %s a ban, whatever the role', async (_action, request) => {
    await expect(request()).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(root.user.findUnique).not.toHaveBeenCalled()
    expect(root.userBan.findUnique).not.toHaveBeenCalled()
    expect(root.$transaction).not.toHaveBeenCalled()
  })
})

describe('reading a ban status', () => {
  function callerWith(session: { role: Role; permissions: string[] } | null) {
    return userBansRouter.createCaller({
      prisma,
      headers: new Headers(),
      session: session && {
        user: {
          id: '00000000-0000-4000-a000-000000000001',
          name: 'Viewer',
          email: 'viewer@example.com',
          showNsfw: false,
          ...session,
        },
      },
    })
  }

  it.each([
    ['a visitor', null, 'UNAUTHORIZED'],
    ['a user without the permission', { role: Role.USER, permissions: [] }, 'FORBIDDEN'],
  ])('is refused for %s', async (_viewer, session, code) => {
    await expect(callerWith(session).checkUserBanStatus({ userId })).rejects.toMatchObject({ code })
    expect(root.userBan.findFirst).not.toHaveBeenCalled()
  })

  it('works with the permission to view bans', async () => {
    root.userBan.findFirst.mockResolvedValue(null)
    const reviewer = { role: Role.MODERATOR, permissions: [PERMISSIONS.VIEW_USER_BANS] }

    await expect(callerWith(reviewer).checkUserBanStatus({ userId })).resolves.toMatchObject({
      isBanned: false,
    })
  })
})
