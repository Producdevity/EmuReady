import { expect, it, vi } from 'vitest'
import { GameModerationService } from '@/features/games/moderation/server/game-moderation.service'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { ApprovalStatus, Role } from '@orm'
import { mobileAdminRouter } from './admin'

vi.mock('@/server/db', () => ({ prisma: {} }))

const adminId = '00000000-0000-4000-a000-000000000001'
const gameId = '00000000-0000-4000-a000-000000000010'
const admin = mobileAdminRouter.createCaller({
  prisma,
  headers: new Headers(),
  apiKey: null,
  viewerId: adminId,
  session: {
    user: {
      id: adminId,
      email: null,
      name: null,
      role: Role.ADMIN,
      permissions: [PERMISSIONS.APPROVE_GAMES],
      showNsfw: false,
    },
  },
})

it('sends the decision of the app and the admin who made it to the moderation service', async () => {
  const review = vi.spyOn(GameModerationService.prototype, 'review').mockRejectedValue('stop')

  await expect(admin.approveGame({ gameId })).rejects.toThrow()
  await expect(admin.rejectGame({ gameId, notes: 'Duplicate' })).rejects.toThrow()

  const actor = expect.objectContaining({ userId: adminId })
  expect(review.mock.calls).toEqual([
    [actor, { id: gameId, status: ApprovalStatus.APPROVED }],
    [actor, { id: gameId, status: ApprovalStatus.REJECTED, notes: 'Duplicate' }],
  ])
})
