import { beforeEach, expect, it, vi } from 'vitest'
import { logger } from '@/lib/logger'
import { AuditAction, AuditEntityType, type PrismaClient } from '@orm/client'
import { logAudit } from './audit.service'

const create = vi.hoisted(() => vi.fn())
vi.mock('@/server/repositories/audit-logs.repository', () => ({
  AuditLogsRepository: class {
    create = create
  },
}))

const prisma = {} as PrismaClient
const entry = { actorId: 'user-1', action: AuditAction.UPDATE, entityType: AuditEntityType.USER }

beforeEach(() => {
  create.mockReset()
})

it('stores dates and missing values the way JSON does', async () => {
  const expiresAt = new Date('2026-01-01T00:00:00.000Z')

  await logAudit(prisma, { ...entry, metadata: { diff: { expiresAt }, reason: undefined } })

  expect(create.mock.calls[0]?.[0]).toMatchObject({
    metadata: { diff: { expiresAt: '2026-01-01T00:00:00.000Z' } },
  })
})

it('logs metadata it cannot store without failing the action', async () => {
  const logError = vi.spyOn(logger, 'error').mockImplementation(() => undefined)

  await logAudit(prisma, { ...entry, metadata: { size: BigInt(1) } })

  expect(create).not.toHaveBeenCalled()
  expect(logError).toHaveBeenCalledOnce()
})
