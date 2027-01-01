import { beforeEach, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role } from '@orm'
import { trustRouter } from './trust'

const applyManualAdjustment = vi.hoisted(() => vi.fn())
vi.mock('@/lib/trust/service', () => ({ createTrustService: () => ({ applyManualAdjustment }) }))

const models = vi.hoisted(() => ({
  trustActionLog: { count: vi.fn() },
  user: { count: vi.fn(), groupBy: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: models }))

const ADMIN_ID = '00000000-0000-4000-a000-000000000001'
const USER_ID = '00000000-0000-4000-a000-000000000002'

const caller = trustRouter.createCaller({
  prisma,
  headers: new Headers(),
  session: {
    user: {
      id: ADMIN_ID,
      email: null,
      name: null,
      role: Role.SUPER_ADMIN,
      permissions: [],
      showNsfw: false,
    },
  },
})

beforeEach(() => vi.resetAllMocks())

it('counts every user in one trust level, also at the boundaries and below zero', async () => {
  models.trustActionLog.count.mockResolvedValue(0)
  models.user.count.mockResolvedValue(23)
  models.user.groupBy.mockResolvedValue([
    { trustScore: -10, _count: { id: 3 } },
    { trustScore: 0, _count: { id: 2 } },
    { trustScore: 99, _count: { id: 3 } },
    { trustScore: 100, _count: { id: 4 } },
    { trustScore: 250, _count: { id: 5 } },
    { trustScore: 1500, _count: { id: 6 } },
  ])

  const { levelDistribution, totalUsers } = await caller.getTrustStats({})

  expect(levelDistribution.map((level) => level.count)).toEqual([8, 4, 5, 0, 0, 6])
  expect(totalUsers).toBe(23)
})

it('records a manual adjustment under the signed-in administrator', async () => {
  const adjustment = { userId: USER_ID, adjustment: 50, reason: 'legitimate adjustment' }

  await caller.adjustTrustScore(adjustment)

  expect(applyManualAdjustment).toHaveBeenCalledExactlyOnceWith({
    ...adjustment,
    adminUserId: ADMIN_ID,
  })
})
