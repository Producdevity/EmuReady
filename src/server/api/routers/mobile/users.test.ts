import { expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role, UserFlagReason } from '@orm'
import { mobileUsersRouter } from './users'

const db = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  userBlock: { findMany: vi.fn() },
  userFlag: { findFirst: vi.fn(), create: vi.fn() },
  notificationEvent: { create: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: db }))

const id = '00000000-0000-4000-8000-000000000001'
const userId = '00000000-0000-4000-8000-000000000002'
const flagId = '00000000-0000-4000-8000-000000000003'
const input = { userId, reason: UserFlagReason.OTHER, description: '  Details  ' }

function caller(signedIn: boolean) {
  return mobileUsersRouter.createCaller({
    prisma,
    headers: new Headers(),
    apiKey: null,
    viewerId: signedIn ? id : null,
    session: signedIn
      ? { user: { id, role: Role.USER, permissions: [], name: null, email: null, showNsfw: false } }
      : null,
  })
}

it('protects users.flag and validates details before accessing the profile', async () => {
  await expect(caller(false).flag(input)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  await expect(caller(true).flag({ ...input, description: ' ' })).rejects.toMatchObject({
    code: 'BAD_REQUEST',
  })
  await expect(
    caller(true).flag({ ...input, description: 'a'.repeat(1001) }),
  ).rejects.toMatchObject({ code: 'BAD_REQUEST' })
  expect(db.user.findUnique).not.toHaveBeenCalled()
})

it('uses the mobile session as reporter and returns only the flag id', async () => {
  db.user.findUnique.mockResolvedValue({ id: userId, userBans: [], settings: null })
  db.userBlock.findMany.mockResolvedValue([])
  db.userFlag.findFirst.mockResolvedValue(null)
  db.userFlag.create.mockResolvedValue({ id: flagId, reportedById: id })
  db.notificationEvent.create.mockResolvedValue({ id: 'event' })
  await expect(caller(true).flag(input)).resolves.toEqual({ id: flagId })
  expect(db.userFlag.create).toHaveBeenCalledExactlyOnceWith({
    data: { userId, reason: input.reason, description: 'Details', reportedById: id },
    select: { id: true },
  })
})
