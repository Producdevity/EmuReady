import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import {
  updateReportVoteCounts,
  type VoteCountChange,
} from '@/features/reports/votes/server/vote-counts'
import { type ListingType } from '@/schemas/common'
import { calculateWilsonScore } from '@/utils/wilson-score'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('vote-counts')
const db = fixtures.db

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let gameId: string
let deviceId: string
let cpuId: string
let authorId: string

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  gameId = (await fixtures.createGame()).id
  deviceId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
  authorId = (await fixtures.createUser()).id
})

afterAll(() => fixtures.cleanup())

const kinds = [
  {
    kind: 'handheld' as ListingType,
    create: async (counts: { upvoteCount: number; downvoteCount: number; voteCount: number }) =>
      (await fixtures.createListing(catalog, { gameId, deviceId }, { authorId, ...counts })).id,
    read: (id: string) =>
      db.listing.findUniqueOrThrow({
        where: { id },
        select: { upvoteCount: true, downvoteCount: true, voteCount: true, successRate: true },
      }),
  },
  {
    kind: 'pc' as ListingType,
    create: async (counts: { upvoteCount: number; downvoteCount: number; voteCount: number }) =>
      (await fixtures.createPcListing(catalog, { gameId, cpuId }, { authorId, ...counts })).id,
    read: (id: string) =>
      db.pcListing.findUniqueOrThrow({
        where: { id },
        select: { upvoteCount: true, downvoteCount: true, voteCount: true, successRate: true },
      }),
  },
]

describe.each(kinds)('$kind report vote counts', (report) => {
  async function apply(start: [number, number], change: VoteCountChange) {
    const id = await report.create({
      upvoteCount: start[0],
      downvoteCount: start[1],
      voteCount: start[0] + start[1],
    })
    await db.$transaction((tx) => updateReportVoteCounts(tx, report.kind, id, change))
    return report.read(id)
  }

  it.each([
    {
      name: 'a new upvote',
      start: [2, 1],
      change: { operation: 'create', value: true },
      end: [3, 1, 4],
    },
    {
      name: 'a new downvote',
      start: [2, 1],
      change: { operation: 'create', value: false },
      end: [2, 2, 4],
    },
    {
      name: 'a removed upvote',
      start: [2, 1],
      change: { operation: 'delete', previous: true },
      end: [1, 1, 2],
    },
    {
      name: 'a removed downvote',
      start: [2, 1],
      change: { operation: 'delete', previous: false },
      end: [2, 0, 2],
    },
    {
      name: 'an upvote turned down',
      start: [2, 1],
      change: { operation: 'update', value: false, previous: true },
      end: [1, 2, 3],
    },
    {
      name: 'a downvote turned up',
      start: [2, 1],
      change: { operation: 'update', value: true, previous: false },
      end: [3, 0, 3],
    },
  ] satisfies { name: string; start: [number, number]; change: VoteCountChange; end: number[] }[])(
    'stores the counts and score after $name',
    async (scenario) => {
      const stored = await apply(scenario.start, scenario.change)
      const [up, down, total] = scenario.end

      expect(stored).toMatchObject({ upvoteCount: up, downvoteCount: down, voteCount: total })
      expect(stored.successRate).toBeCloseTo(calculateWilsonScore(up ?? 0, down ?? 0), 10)
    },
  )

  it('leaves counts alone when a vote is repeated', async () => {
    const stored = await apply([2, 1], { operation: 'update', value: true, previous: true })
    expect(stored).toMatchObject({ upvoteCount: 2, downvoteCount: 1, voteCount: 3 })
  })

  it('never lets counts drop below zero', async () => {
    const stored = await apply([0, 0], { operation: 'delete', previous: true })
    expect(stored).toMatchObject({ upvoteCount: 0, downvoteCount: 0, voteCount: 0 })
  })

  it('reports a missing report as not found', async () => {
    await expect(
      db.$transaction((tx) =>
        updateReportVoteCounts(tx, report.kind, randomUUID(), { operation: 'create', value: true }),
      ),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})
