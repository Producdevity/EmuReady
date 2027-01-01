import { beforeEach, describe, expect, it, vi } from 'vitest'
import { getSerializableAppError } from '@/lib/app-error-cause'
import { DomainError } from '@/lib/errors'
import { prisma } from '@/server/db'
import { Prisma } from '@orm/client'
import { BaseRepository } from './base.repository'

const mocks = vi.hoisted(() => ({ error: vi.fn() }))
vi.mock('@/lib/logger', () => ({ logger: { error: mocks.error } }))

vi.mock('@orm/client', async () => {
  const actual = await import('@orm/client')
  return {
    ...actual,
    Prisma: {
      ...actual.Prisma,
      QueryMode: { insensitive: 'insensitive' },
      SortOrder: { asc: 'asc', desc: 'desc' },
    },
  }
})

class TestRepository extends BaseRepository {
  execute(operation: () => Promise<unknown>) {
    return this.handleDatabaseOperation(operation, 'test operation')
  }
}

describe('BaseRepository', () => {
  let repository: TestRepository

  beforeEach(() => {
    vi.clearAllMocks()
    repository = new TestRepository(prisma)
  })

  it.each([
    {
      name: 'a provider failure',
      providerError: Object.assign(new Error('Connection failed'), { code: 'ECONNRESET' }),
    },
    {
      name: 'an unmapped Prisma failure',
      providerError: new Prisma.PrismaClientKnownRequestError('Column missing', {
        code: 'P2022',
        clientVersion: 'test',
        meta: { column: 'private_column' },
      }),
    },
  ])('logs $name with its cause but tells clients nothing about it', async ({ providerError }) => {
    const error: unknown = await repository
      .execute(() => Promise.reject(providerError))
      .catch((failure: unknown) => failure)

    if (!(error instanceof DomainError) || !error.cause) throw error
    expect(error.message).toBe('Database error during test operation')
    expect(error.cause.cause).toBe(providerError)
    expect(getSerializableAppError(error.cause)).toBeNull()
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(
      '[BaseRepository] Database error',
      error.cause,
      { context: 'test operation' },
    )
  })
})
