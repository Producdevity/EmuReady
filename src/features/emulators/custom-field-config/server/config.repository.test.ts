import { describe, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Prisma } from '@orm/client'
import { CustomFieldConfigRepository } from './config.repository'

const database = vi.hoisted(() => ({ $connect: vi.fn(), $transaction: vi.fn() }))
vi.mock('@/server/db', () => ({ prisma: database }))

describe('configuration persistence', () => {
  it('uses serializable transactions and translates conflicts', async () => {
    const error = Object.assign(new Error('write conflict'), { code: 'P2034' })
    database.$transaction.mockRejectedValue(error)
    const repository = new CustomFieldConfigRepository(prisma)
    await expect(repository.transaction(async () => undefined)).rejects.toMatchObject({
      kind: 'CONFLICT',
    })
    expect(database.$transaction).toHaveBeenCalledWith(expect.any(Function), {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 30_000,
    })
  })

  it('preserves an unexpected database failure as the configuration error cause', async () => {
    const cause = new Error('Connection closed during commit')
    database.$transaction.mockRejectedValue(cause)
    const repository = new CustomFieldConfigRepository(prisma)

    await expect(repository.transaction(async () => undefined)).rejects.toMatchObject({
      kind: 'INTERNAL_SERVER_ERROR',
      message: 'Database error during apply custom field configuration',
      cause,
    })
  })
})
