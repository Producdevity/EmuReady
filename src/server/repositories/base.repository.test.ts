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

type BatchQueryFn = (params: {
  cursor?: { id: string }
  take: number
  skip?: number
}) => Promise<{ id: string }[]>

class TestRepository extends BaseRepository {
  execute(operation: () => Promise<unknown>) {
    return this.handleDatabaseOperation(operation, 'test operation')
  }

  async *iterateBatches<T extends { id: string }>(
    queryFn: (params: { cursor?: { id: string }; take: number; skip?: number }) => Promise<T[]>,
    batchSize?: number,
  ) {
    yield* this.cursorBatchIterator(queryFn, batchSize)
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

  it.each([
    { name: 'a shorter last batch', pages: [['a', 'b'], ['c', 'd'], ['e']], batches: 3 },
    { name: 'an empty batch after a full one', pages: [['a', 'b'], []], batches: 1 },
    { name: 'nothing at all', pages: [[]], batches: 0 },
  ])('reads in batches until $name', async ({ pages, batches }) => {
    const queryFn = vi.fn<BatchQueryFn>()
    for (const page of pages) queryFn.mockResolvedValueOnce(page.map((id) => ({ id })))

    const read: { id: string }[][] = []
    for await (const batch of repository.iterateBatches(queryFn, 2)) read.push(batch)

    expect(read.map((batch) => batch.map(({ id }) => id))).toEqual(pages.slice(0, batches))
    expect(queryFn.mock.calls.map(([params]) => params)).toEqual(
      pages.map((_, index) =>
        index === 0 ? { take: 2 } : { take: 2, skip: 1, cursor: { id: pages[index - 1].at(-1) } },
      ),
    )
  })
})
