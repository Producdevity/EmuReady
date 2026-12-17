import { randomUUID } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { type ListingType } from '@/schemas/common'
import {
  analyzeVotePatterns,
  getUserVotes,
  getVotesOnAuthorListings,
} from '@/server/services/vote-investigation.service'
import { ApprovalStatus, PcOs } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('vote-investigation')
const db = fixtures.db

let catalog: Awaited<ReturnType<typeof fixtures.createReportCatalog>>
let deviceId: string
let cpuId: string

beforeAll(async () => {
  catalog = await fixtures.createReportCatalog()
  deviceId = (await fixtures.createDevice()).id
  cpuId = (await fixtures.createCpu()).id
})

afterAll(() => fixtures.cleanup())

const MINUTE = 60 * 1000

interface VoteSpec {
  author: { id: string } | null
  value: boolean
  minutesAgo: number
  type?: ListingType
  title?: string
  nullified?: boolean
}

// One report per vote, because a user votes once per report.
async function castVotes(voterId: string, specs: VoteSpec[]) {
  const system = await fixtures.createSystem()
  const games = new Map<string, string>()
  async function gameFor(title: string) {
    const known = games.get(title)
    if (known) return known
    const game = await fixtures.createGame({ systemId: system.id, title })
    games.set(title, game.id)
    return game.id
  }

  const ids: string[] = []
  for (const spec of specs) {
    const id = randomUUID()
    const gameId = await gameFor(spec.title ?? 'Default Game')
    const base = {
      id,
      gameId,
      authorId: spec.author?.id ?? null,
      emulatorId: catalog.emulator.id,
      performanceId: catalog.performance.id,
      status: ApprovalStatus.APPROVED,
    }
    const vote = {
      userId: voterId,
      value: spec.value,
      createdAt: new Date(Date.now() - spec.minutesAgo * MINUTE),
      nullifiedAt: spec.nullified ? new Date() : null,
    }
    if (spec.type === 'pc') {
      await db.pcListing.create({
        data: { ...base, cpuId, memorySize: 16, os: PcOs.LINUX, osVersion: 'test' },
      })
      await db.pcListingVote.create({ data: { ...vote, pcListingId: id } })
    } else {
      await db.listing.create({ data: { ...base, deviceId } })
      await db.vote.create({ data: { ...vote, listingId: id } })
    }
    ids.push(id)
  }
  return ids
}

async function spreadVotes(
  voterId: string,
  count: number,
  options: { author?: { id: string } | null; value?: boolean; stepMinutes: number },
) {
  const author = options.author === undefined ? await fixtures.createUser() : options.author
  await castVotes(
    voterId,
    Array.from({ length: count }, (_, index) => ({
      author,
      value: options.value ?? true,
      minutesAgo: index * options.stepMinutes,
    })),
  )
}

const defaults = {
  page: 1,
  limit: 50,
  voteType: 'all',
  listingType: 'all',
  sortField: 'createdAt',
  sortDirection: 'desc',
  includeNullified: false,
} as const

describe('getUserVotes', () => {
  it('returns the vote with its report, game and author', async () => {
    const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const [reportId] = await castVotes(voter.id, [
      { author, value: false, minutesAgo: 5, title: 'Metroid Prime' },
    ])

    const result = await getUserVotes(db, { ...defaults, userId: voter.id })

    expect(result.items).toEqual([
      {
        id: expect.any(String),
        value: false,
        createdAt: expect.any(Date),
        nullifiedAt: null,
        type: 'handheld',
        listingId: reportId,
        listingTitle: 'Metroid Prime',
        authorId: author.id,
        authorName: author.name,
      },
    ])
    expect(result.pagination).toMatchObject({ total: 1, page: 1, pages: 1, hasNextPage: false })
  })

  it('returns a PC Report vote the same way', async () => {
    const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const [reportId] = await castVotes(voter.id, [
      { author, value: true, minutesAgo: 5, type: 'pc', title: 'Halo' },
    ])

    const result = await getUserVotes(db, { ...defaults, userId: voter.id, listingType: 'pc' })

    expect(result.items).toMatchObject([
      { type: 'pc', listingId: reportId, listingTitle: 'Halo', authorId: author.id, value: true },
    ])
  })

  it('reports a vote on a report without an author', async () => {
    const voter = await fixtures.createUser()
    await castVotes(voter.id, [{ author: null, value: true, minutesAgo: 1 }])

    const result = await getUserVotes(db, { ...defaults, userId: voter.id })

    expect(result.items).toMatchObject([{ authorId: null, authorName: null }])
  })

  describe.each(['handheld', 'pc'] as const)('only %s votes', (listingType) => {
    it('pages by the database and counts all of them', async () => {
      const voter = await fixtures.createUser()
      const author = await fixtures.createUser()
      const other: ListingType = listingType === 'pc' ? 'handheld' : 'pc'
      await castVotes(voter.id, [
        ...[0, 1, 2, 3, 4].map((index) => ({
          author,
          value: true,
          minutesAgo: index,
          type: listingType,
        })),
        { author, value: true, minutesAgo: 0, type: other },
      ])

      const second = await getUserVotes(db, {
        ...defaults,
        userId: voter.id,
        listingType,
        limit: 2,
        page: 2,
      })

      expect(second.items).toHaveLength(2)
      expect(second.items.every((item) => item.type === listingType)).toBe(true)
      expect(second.pagination).toMatchObject({
        total: 5,
        pages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      })
    })

    it('sorts by game title across pages', async () => {
      const voter = await fixtures.createUser()
      const author = await fixtures.createUser()
      await castVotes(
        voter.id,
        ['Charlie', 'Alpha', 'Delta', 'Bravo'].map((title, index) => ({
          author,
          value: true,
          minutesAgo: index,
          type: listingType,
          title,
        })),
      )

      const first = await getUserVotes(db, {
        ...defaults,
        userId: voter.id,
        listingType,
        sortField: 'listingTitle',
        sortDirection: 'asc',
        limit: 2,
      })
      const second = await getUserVotes(db, {
        ...defaults,
        userId: voter.id,
        listingType,
        sortField: 'listingTitle',
        sortDirection: 'asc',
        limit: 2,
        page: 2,
      })

      expect(first.items.map((item) => item.listingTitle)).toEqual(['Alpha', 'Bravo'])
      expect(second.items.map((item) => item.listingTitle)).toEqual(['Charlie', 'Delta'])
    })
  })

  describe('handheld and PC votes together', () => {
    async function mixedVoter() {
      const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
      await castVotes(voter.id, [
        { author, value: true, minutesAgo: 10, title: 'Delta' },
        { author, value: false, minutesAgo: 8, title: 'Alpha', type: 'pc' },
        { author, value: true, minutesAgo: 6, title: 'Charlie' },
        { author, value: false, minutesAgo: 4, title: 'Bravo', type: 'pc' },
        { author, value: true, minutesAgo: 2, title: 'Echo', type: 'pc' },
      ])
      return voter
    }

    it('merges both kinds newest first and pages the merged list', async () => {
      const voter = await mixedVoter()

      const first = await getUserVotes(db, { ...defaults, userId: voter.id, limit: 2 })
      const third = await getUserVotes(db, { ...defaults, userId: voter.id, limit: 2, page: 3 })

      expect(first.items.map((item) => item.listingTitle)).toEqual(['Echo', 'Bravo'])
      expect(first.pagination).toMatchObject({ total: 5, pages: 3 })
      expect(third.items.map((item) => item.listingTitle)).toEqual(['Delta'])
      expect(third.pagination).toMatchObject({ hasNextPage: false, hasPreviousPage: true })
    })

    it('sorts by game title', async () => {
      const voter = await mixedVoter()

      const result = await getUserVotes(db, {
        ...defaults,
        userId: voter.id,
        sortField: 'listingTitle',
        sortDirection: 'asc',
      })

      expect(result.items.map((item) => item.listingTitle)).toEqual([
        'Alpha',
        'Bravo',
        'Charlie',
        'Delta',
        'Echo',
      ])
    })

    it('sorts by value, downvotes first when ascending', async () => {
      const voter = await mixedVoter()

      const result = await getUserVotes(db, {
        ...defaults,
        userId: voter.id,
        sortField: 'value',
        sortDirection: 'asc',
      })

      expect(result.items.map((item) => item.value)).toEqual([false, false, true, true, true])
    })

    it.each([
      { voteType: 'up', expected: ['Echo', 'Charlie', 'Delta'] },
      { voteType: 'down', expected: ['Bravo', 'Alpha'] },
    ] as const)('keeps only the $voteType votes of both kinds', async (scenario) => {
      const voter = await mixedVoter()

      const result = await getUserVotes(db, {
        ...defaults,
        userId: voter.id,
        voteType: scenario.voteType,
      })

      expect(result.items.map((item) => item.listingTitle)).toEqual(scenario.expected)
      expect(result.pagination.total).toBe(scenario.expected.length)
    })
  })

  it('hides nullified votes unless asked for them', async () => {
    const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    await castVotes(voter.id, [
      { author, value: true, minutesAgo: 3, title: 'Active' },
      { author, value: true, minutesAgo: 2, title: 'Nullified', nullified: true },
      { author, value: true, minutesAgo: 1, title: 'Nullified PC', type: 'pc', nullified: true },
    ])

    const hidden = await getUserVotes(db, { ...defaults, userId: voter.id })
    const shown = await getUserVotes(db, { ...defaults, userId: voter.id, includeNullified: true })

    expect(hidden.items.map((item) => item.listingTitle)).toEqual(['Active'])
    expect(hidden.pagination.total).toBe(1)
    expect(shown.items.map((item) => item.listingTitle)).toEqual([
      'Nullified PC',
      'Nullified',
      'Active',
    ])
    expect(shown.items.map((item) => item.nullifiedAt !== null)).toEqual([true, true, false])
  })
})

describe('getVotesOnAuthorListings', () => {
  const page = { page: 1, limit: 50 }

  async function authorWithVoters() {
    const [author, alice, bob, carol] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser({ name: 'alice' }),
      fixtures.createUser({ name: 'bob' }),
      fixtures.createUser({ name: 'carol' }),
    ])
    await castVotes(alice.id, [
      { author, value: true, minutesAgo: 1, title: 'One' },
      { author, value: false, minutesAgo: 2, title: 'Two' },
    ])
    await castVotes(bob.id, [
      { author, value: false, minutesAgo: 3, title: 'Three' },
      { author, value: false, minutesAgo: 4, title: 'Four', type: 'pc' },
      { author, value: true, minutesAgo: 5, title: 'Five' },
    ])
    await castVotes(carol.id, [
      { author, value: true, minutesAgo: 6, title: 'Six' },
      { author, value: true, minutesAgo: 7, title: 'Seven', nullified: true },
    ])
    return { author, alice, bob, carol }
  }

  it('groups the votes on the author’s reports by voter, most downvotes first', async () => {
    const { author, alice, bob, carol } = await authorWithVoters()

    const result = await getVotesOnAuthorListings(db, { ...page, authorId: author.id })

    expect(
      result.items.map((voter) => [
        voter.voterId,
        voter.totalVotes,
        voter.upvotes,
        voter.downvotes,
      ]),
    ).toEqual([
      [bob.id, 3, 1, 2],
      [alice.id, 2, 1, 1],
      [carol.id, 1, 1, 0],
    ])
    expect(result.items[0]?.voterName).toBe('bob')
    expect(
      result.items[0]?.votes
        .map((vote) => `${vote.listingTitle}:${vote.type}:${vote.value}`)
        .sort(),
    ).toEqual(['Five:handheld:true', 'Four:pc:false', 'Three:handheld:false'])
    expect(result.pagination.total).toBe(3)
  })

  it('pages the voters', async () => {
    const { author, alice, carol } = await authorWithVoters()

    const second = await getVotesOnAuthorListings(db, { authorId: author.id, page: 2, limit: 2 })

    expect(second.items.map((voter) => voter.voterId)).toEqual([carol.id])
    expect(second.pagination).toMatchObject({ total: 3, pages: 2, hasNextPage: false })
    const first = await getVotesOnAuthorListings(db, { authorId: author.id, page: 1, limit: 2 })
    expect(first.items.map((voter) => voter.voterId)).toContain(alice.id)
  })

  it('narrows to one voter', async () => {
    const { author, alice } = await authorWithVoters()

    const result = await getVotesOnAuthorListings(db, {
      ...page,
      authorId: author.id,
      voterId: alice.id,
    })

    expect(result.items.map((voter) => voter.voterId)).toEqual([alice.id])
  })

  it('returns nothing for an author nobody voted on', async () => {
    const author = await fixtures.createUser()

    const result = await getVotesOnAuthorListings(db, { ...page, authorId: author.id })

    expect(result.items).toEqual([])
    expect(result.pagination.total).toBe(0)
  })
})

describe('analyzeVotePatterns', () => {
  async function analyze(voterId: string) {
    return analyzeVotePatterns(db, voterId)
  }

  it('summarises the voter’s active votes', async () => {
    const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    await castVotes(voter.id, [
      { author, value: true, minutesAgo: 60 },
      { author, value: true, minutesAgo: 30, type: 'pc' },
      { author, value: false, minutesAgo: 3 * 24 * 60 },
      { author, value: false, minutesAgo: 2 * 24 * 60, nullified: true },
    ])

    const result = await analyze(voter.id)

    expect(result.summary).toMatchObject({
      totalVotes: 3,
      upvotes: 2,
      downvotes: 1,
      downvotePercentage: 33.33,
      votesLast24h: 2,
      votesLast7d: 3,
    })
    expect(result.summary.averageVotesPerDay).toBeCloseTo(1, 1)
    expect(result.flags).toEqual([])
  })

  it('returns an empty analysis for a user without votes', async () => {
    const voter = await fixtures.createUser()

    expect(await analyze(voter.id)).toEqual({
      summary: {
        totalVotes: 0,
        upvotes: 0,
        downvotes: 0,
        downvotePercentage: 0,
        votesLast24h: 0,
        votesLast7d: 0,
        averageVotesPerDay: 0,
      },
      targetedAuthors: [],
      flags: [],
    })
  })

  it('averages over at least one day', async () => {
    const voter = await fixtures.createUser()
    await spreadVotes(voter.id, 3, { stepMinutes: 1 })

    expect((await analyze(voter.id)).summary.averageVotesPerDay).toBe(3)
  })

  describe('RAPID_VOTING', () => {
    it.each([
      { count: 11, severity: 'medium' },
      { count: 21, severity: 'high' },
    ] as const)('flags $count votes in five minutes as $severity', async (scenario) => {
      const voter = await fixtures.createUser()
      await spreadVotes(voter.id, scenario.count, { stepMinutes: 0.1 })

      const { flags } = await analyze(voter.id)

      expect(flags).toContainEqual({
        type: 'RAPID_VOTING',
        severity: scenario.severity,
        description: `${scenario.count} votes within a 5-minute window`,
      })
    })

    it('does not flag ten votes in five minutes, or votes spread out', async () => {
      const [fast, slow] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
      await spreadVotes(fast.id, 10, { stepMinutes: 0.1 })
      await spreadVotes(slow.id, 12, { stepMinutes: 10 })

      expect((await analyze(fast.id)).flags.map((flag) => flag.type)).not.toContain('RAPID_VOTING')
      expect((await analyze(slow.id)).flags.map((flag) => flag.type)).not.toContain('RAPID_VOTING')
    })
  })

  describe('SINGLE_AUTHOR_TARGETING', () => {
    async function downvote(voterId: string, onTarget: number, onOthers: number) {
      const target = await fixtures.createUser({ name: 'the target' })
      await spreadVotes(voterId, onTarget, { author: target, value: false, stepMinutes: 60 })
      await spreadVotes(voterId, onOthers, { value: false, stepMinutes: 60 })
      return target
    }

    it('flags more than half of the downvotes on one author', async () => {
      const voter = await fixtures.createUser()
      await downvote(voter.id, 3, 2)

      expect((await analyze(voter.id)).flags).toContainEqual({
        type: 'SINGLE_AUTHOR_TARGETING',
        severity: 'medium',
        description: '60% of downvotes target the target (3/5)',
      })
    })

    it('flags it as high above 80%', async () => {
      const voter = await fixtures.createUser()
      await downvote(voter.id, 5, 0)

      const flag = (await analyze(voter.id)).flags.find(
        (item) => item.type === 'SINGLE_AUTHOR_TARGETING',
      )

      expect(flag).toMatchObject({ severity: 'high' })
    })

    it('does not flag two downvotes or an even split', async () => {
      const [few, split] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
      await downvote(few.id, 2, 0)
      await downvote(split.id, 2, 2)

      for (const voter of [few, split]) {
        expect((await analyze(voter.id)).flags.map((flag) => flag.type)).not.toContain(
          'SINGLE_AUTHOR_TARGETING',
        )
      }
    })
  })

  describe('ALL_DOWNVOTES', () => {
    async function votesWithDownvotes(voterId: string, down: number, up: number) {
      await spreadVotes(voterId, down, { value: false, stepMinutes: 60 })
      await spreadVotes(voterId, up, { value: true, stepMinutes: 60 })
    }

    it('rates 10 of 11 as medium and 20 of 21 as high', async () => {
      const [medium, high] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
      await votesWithDownvotes(medium.id, 10, 1)
      await votesWithDownvotes(high.id, 20, 1)

      const flagOf = async (voterId: string) =>
        (await analyze(voterId)).flags.find((item) => item.type === 'ALL_DOWNVOTES')

      expect(await flagOf(medium.id)).toMatchObject({
        severity: 'medium',
        description: '91% of all votes are downvotes (10/11)',
      })
      expect(await flagOf(high.id)).toMatchObject({ severity: 'high' })
    })

    it('does not flag five votes or exactly 90% downvotes', async () => {
      const [small, exact] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
      await votesWithDownvotes(small.id, 5, 0)
      await votesWithDownvotes(exact.id, 9, 1)

      for (const voter of [small, exact]) {
        expect((await analyze(voter.id)).flags.map((flag) => flag.type)).not.toContain(
          'ALL_DOWNVOTES',
        )
      }
    })
  })

  describe('HIGH_VOLUME', () => {
    it.each([
      { count: 31, severity: 'medium' },
      { count: 51, severity: 'high' },
    ] as const)('flags $count votes in a day as $severity', async (scenario) => {
      const voter = await fixtures.createUser()
      await spreadVotes(voter.id, scenario.count, { stepMinutes: 25 })

      expect((await analyze(voter.id)).flags).toContainEqual({
        type: 'HIGH_VOLUME',
        severity: scenario.severity,
        description: `${scenario.count} votes in the last 24 hours`,
      })
    })

    it('does not flag 30 votes in a day', async () => {
      const voter = await fixtures.createUser()
      await spreadVotes(voter.id, 30, { stepMinutes: 25 })

      expect((await analyze(voter.id)).flags.map((flag) => flag.type)).not.toContain('HIGH_VOLUME')
    })
  })

  describe('targeted authors', () => {
    it('ranks authors by downvotes and gives each one’s share of all votes', async () => {
      const [voter, heavy, light] = await Promise.all([
        fixtures.createUser(),
        fixtures.createUser({ name: 'heavy' }),
        fixtures.createUser({ name: 'light' }),
      ])
      await castVotes(voter.id, [
        { author: light, value: true, minutesAgo: 1, type: 'pc' },
        { author: heavy, value: false, minutesAgo: 2 },
        { author: heavy, value: false, minutesAgo: 3, type: 'pc' },
        { author: heavy, value: true, minutesAgo: 4 },
      ])

      const { targetedAuthors } = await analyze(voter.id)

      expect(targetedAuthors).toEqual([
        { authorId: heavy.id, authorName: 'heavy', totalVotes: 3, downvotes: 2, concentration: 75 },
        { authorId: light.id, authorName: 'light', totalVotes: 1, downvotes: 0, concentration: 25 },
      ])
    })

    it('lists at most 20 authors and skips reports without an author', async () => {
      const voter = await fixtures.createUser()
      const authors = await Promise.all(Array.from({ length: 22 }, () => fixtures.createUser()))
      await castVotes(voter.id, [
        ...authors.map((author, index) => ({
          author,
          value: false,
          minutesAgo: index + 1,
          type: index % 2 === 0 ? ('pc' as const) : ('handheld' as const),
        })),
        { author: null, value: false, minutesAgo: 30 },
      ])

      const result = await analyze(voter.id)

      expect(result.targetedAuthors).toHaveLength(20)
      expect(result.summary.totalVotes).toBe(23)
    })
  })

  it('raises several flags for one voter', async () => {
    const voter = await fixtures.createUser()
    await spreadVotes(voter.id, 12, { value: false, stepMinutes: 0.1 })

    const types = (await analyze(voter.id)).flags.map((flag) => flag.type).sort()

    expect(types).toEqual(['ALL_DOWNVOTES', 'RAPID_VOTING', 'SINGLE_AUTHOR_TARGETING'])
  })
})
