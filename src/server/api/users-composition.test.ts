import { expect, it, vi } from 'vitest'
import { AccountDeletionService } from '@/features/accounts/server/account-deletion.service'
import { prisma } from '@/server/db'
import { PERMISSIONS } from '@/utils/permission-system'
import { Role } from '@orm'
import { appRouter } from './root'

const targetId = '00000000-0000-4000-a000-000000000002'
const database = vi.hoisted(() => ({ user: { findUnique: vi.fn(), delete: vi.fn() } }))
vi.mock('@/server/db', () => ({ prisma: database }))

it('deletes a user through the complete account deletion', async () => {
  database.user.findUnique.mockResolvedValue({ id: targetId, role: Role.USER })
  const deleteAccount = vi
    .spyOn(AccountDeletionService.prototype, 'deleteAccount')
    .mockResolvedValue(undefined)
  const caller = appRouter.createCaller({
    prisma,
    headers: new Headers(),
    session: {
      user: {
        id: '00000000-0000-4000-a000-000000000001',
        name: null,
        email: null,
        role: Role.ADMIN,
        permissions: [PERMISSIONS.MANAGE_USERS],
        showNsfw: false,
      },
    },
  })

  await expect(caller.users.delete({ userId: targetId })).resolves.toEqual({ success: true })
  expect(deleteAccount).toHaveBeenCalledExactlyOnceWith(targetId)
  expect(database.user.delete).not.toHaveBeenCalled()
})
