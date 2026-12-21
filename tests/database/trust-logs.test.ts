import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { GetTrustLogsSchema } from '@/schemas/trust'
import { TrustAdminRepository } from '@/server/repositories/trust-admin.repository'
import { TrustAction } from '@orm'
import { createRepositoryFixtures } from './repository.fixtures'
import type { z } from 'zod'

const fixtures = createRepositoryFixtures('trust-logs')
const { db, prefix } = fixtures
const repository = new TrustAdminRepository(db)

afterAll(fixtures.cleanup)

function list(input: z.input<typeof GetTrustLogsSchema>) {
  return repository.listLogs(GetTrustLogsSchema.parse({ search: prefix, ...input }))
}

describe('the trust log', () => {
  beforeAll(async () => {
    const [low, high] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    await db.user.update({ where: { id: high.id }, data: { trustScore: 50 } })
    const createdAt = new Date('2026-01-01T00:00:00Z')
    await db.trustActionLog.createMany({
      data: [low, low, low, high].map((user) => ({
        userId: user.id,
        action: TrustAction.UPVOTE,
        weight: 1,
        createdAt,
      })),
    })
    await db.trustActionLog.create({
      data: {
        userId: high.id,
        action: TrustAction.LISTING_APPROVED,
        weight: 6,
        createdAt: new Date('2026-01-02T00:00:00Z'),
      },
    })
  })

  it.each([
    {},
    ...(['createdAt', 'action', 'weight', 'user.trustScore'] as const).map((sortField) => ({
      sortField,
      sortDirection: 'asc' as const,
    })),
  ])('pages through equal rows without repeating or skipping one for %o', async (sort) => {
    const pages = await Promise.all(
      [1, 2, 3, 4, 5].map((page) => list({ ...sort, page, limit: 1 })),
    )

    expect(new Set(pages.flatMap((page) => page.logs.map((log) => log.id))).size).toBe(5)
    expect(pages[0]?.pagination).toMatchObject({ total: 5, pages: 5 })
  })

  it('shows the latest action first by default', async () => {
    const { logs } = await list({})

    expect(logs[0]?.action).toBe(TrustAction.LISTING_APPROVED)
  })

  it('sorts by the trust score of the user', async () => {
    const { logs } = await list({ sortField: 'user.trustScore', sortDirection: 'desc' })

    expect(logs.map((log) => log.user.trustScore)).toEqual([50, 50, 0, 0, 0])
  })

  it('applies the search and the action filter to the page and the total', async () => {
    const result = await list({
      search: prefix.toUpperCase(),
      action: TrustAction.UPVOTE,
      limit: 2,
      page: 2,
    })

    expect(result.logs.map((log) => log.action)).toEqual([TrustAction.UPVOTE, TrustAction.UPVOTE])
    expect(result.pagination).toMatchObject({ total: 4, pages: 2 })
  })
})
