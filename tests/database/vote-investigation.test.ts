import { afterAll, describe, expect, it } from 'vitest'
import {
  analyzeVotePatterns,
  getUserVotes,
  getVotesOnAuthorListings,
} from '@/features/reports/votes/server/vote-investigation.service'
import { ListingType } from '@/schemas/common'
import { type GetUserVotesInput } from '@/schemas/voteInvestigation'
import { createVoteFixtures, type VoteSpec } from './vote.fixtures'

const fixtures = createVoteFixtures('vote-investigation')
const { db } = fixtures

afterAll(fixtures.cleanup)

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

function minutesAgo(minutes: number) {
  return new Date(Date.now() - minutes * MINUTE)
}

function votes(count: number, spec: (index: number) => VoteSpec) {
  return Array.from({ length: count }, (_, index) => spec(index))
}

function listVotes(userId: string, options: Partial<GetUserVotesInput> = {}) {
  return getUserVotes(db, {
    userId,
    page: 1,
    limit: 10,
    voteType: 'all',
    listingType: 'all',
    sortField: 'createdAt',
    sortDirection: 'desc',
    includeNullified: false,
    ...options,
  })
}

async function castTitled(userId: string, authorId: string | null, title: string, spec: VoteSpec) {
  const report = await fixtures.createHandheldReport(authorId, title)
  return db.vote.create({
    data: { userId, listingId: report.id, value: spec.value, createdAt: spec.createdAt },
  })
}

async function castPcTitled(
  userId: string,
  authorId: string | null,
  title: string,
  spec: VoteSpec,
) {
  const report = await fixtures.createPcReport(authorId, title)
  return db.pcListingVote.create({
    data: { userId, pcListingId: report.id, value: spec.value, createdAt: spec.createdAt },
  })
}

const kinds = [
  {
    kind: ListingType.enum.handheld,
    cast: castTitled,
    castVotes: fixtures.castHandheldVotes,
    markNullified: (where: { id: string } | { userId: string }) =>
      db.vote.updateMany({ where, data: { nullifiedAt: new Date() } }),
  },
  {
    kind: ListingType.enum.pc,
    cast: castPcTitled,
    castVotes: fixtures.castPcVotes,
    markNullified: (where: { id: string } | { userId: string }) =>
      db.pcListingVote.updateMany({ where, data: { nullifiedAt: new Date() } }),
  },
]

function title(name: string) {
  return `${fixtures.prefix}-${name}`
}

describe('listing a user’s votes', () => {
  it('returns handheld votes only for the handheld filter', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Mario', { value: true })
    await castTitled(voter.id, null, 'Zelda', { value: false })
    await castPcTitled(voter.id, null, 'Doom', { value: true })

    const result = await listVotes(voter.id, { listingType: 'handheld' })

    expect(result.items).toHaveLength(2)
    expect(result.items.every((item) => item.type === 'handheld')).toBe(true)
    expect(result.pagination.total).toBe(2)
  })

  it('returns PC votes only for the PC filter', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Mario', { value: true })
    await castPcTitled(voter.id, null, 'Doom', { value: true })

    const result = await listVotes(voter.id, { listingType: 'pc' })

    expect(result.items.map((item) => item.type)).toEqual(['pc'])
    expect(result.pagination.total).toBe(1)
  })

  it('combines both kinds, newest first', async () => {
    const voter = await fixtures.createUser()
    const older = await castTitled(voter.id, null, 'Mario', {
      value: true,
      createdAt: minutesAgo(30),
    })
    const middle = await castTitled(voter.id, null, 'Zelda', {
      value: true,
      createdAt: minutesAgo(20),
    })
    const newest = await castPcTitled(voter.id, null, 'Doom', {
      value: true,
      createdAt: minutesAgo(10),
    })

    const result = await listVotes(voter.id)

    expect(result.items.map((item) => item.id)).toEqual([newest.id, middle.id, older.id])
    expect(result.pagination.total).toBe(3)
  })

  it('names the hardware and emulator of both kinds', async () => {
    const voter = await fixtures.createUser()
    const handheld = await castTitled(voter.id, null, 'Mario', { value: true })
    const pc = await castPcTitled(voter.id, null, 'Doom', { value: true })
    const [listing, pcListing] = await Promise.all([
      db.listing.findUniqueOrThrow({
        where: { id: handheld.listingId },
        select: { emulator: true, device: { include: { brand: true } } },
      }),
      db.pcListing.findUniqueOrThrow({
        where: { id: pc.pcListingId },
        select: { emulator: true, cpu: { include: { brand: true } } },
      }),
    ])

    const byDevice = await listVotes(voter.id, { search: listing.device.modelName })
    const byCpu = await listVotes(voter.id, { search: pcListing.cpu.modelName })
    const byEmulator = await listVotes(voter.id, { search: listing.emulator.name })
    expect(byDevice.items.map((item) => item.id)).toEqual([handheld.id])
    expect(byCpu.items.map((item) => item.id)).toEqual([pc.id])
    expect(byEmulator.items.map((item) => item.id).sort()).toEqual([handheld.id, pc.id].sort())
    const { items } = await listVotes(voter.id)
    const vote = (id: string) => items.find((item) => item.id === id)

    expect(vote(handheld.id)).toMatchObject({
      hardware: `${listing.device.brand.name} ${listing.device.modelName}`,
      emulator: listing.emulator.name,
    })
    expect(vote(pc.id)).toMatchObject({
      hardware: `${pcListing.cpu.brand.name} ${pcListing.cpu.modelName} / Integrated Graphics`,
      emulator: pcListing.emulator.name,
    })
  })

  it('filters by vote direction', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Mario', { value: true })
    await castTitled(voter.id, null, 'Zelda', { value: false })
    await castPcTitled(voter.id, null, 'Doom', { value: false })

    const up = await listVotes(voter.id, { voteType: 'up' })
    const down = await listVotes(voter.id, { voteType: 'down' })

    expect(up.items.map((item) => item.value)).toEqual([true])
    expect(down.items.map((item) => item.value)).toEqual([false, false])
  })

  it('hides nullified votes unless asked to include them', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Mario', { value: true })
    const nullified = await castTitled(voter.id, null, 'Zelda', { value: true })
    await db.vote.update({ where: { id: nullified.id }, data: { nullifiedAt: new Date() } })
    const nullifiedPc = await castPcTitled(voter.id, null, 'Doom', { value: true })
    await db.pcListingVote.update({
      where: { id: nullifiedPc.id },
      data: { nullifiedAt: new Date() },
    })

    const hidden = await listVotes(voter.id)
    const included = await listVotes(voter.id, { includeNullified: true })

    expect(hidden.items.map((item) => item.id)).not.toContain(nullified.id)
    expect(hidden.items.map((item) => item.id)).not.toContain(nullifiedPc.id)
    expect(hidden.pagination.total).toBe(1)
    expect(included.items).toHaveLength(3)
    expect(included.items.find((item) => item.id === nullifiedPc.id)?.nullifiedAt).toBeInstanceOf(
      Date,
    )
    expect(included.items.find((item) => item.id === nullified.id)?.nullifiedAt).toBeInstanceOf(
      Date,
    )
  })

  it('finds both kinds of vote by game title', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Zelda', { value: true })
    await castPcTitled(voter.id, null, 'Zelda PC', { value: true })
    await castTitled(voter.id, null, 'Mario', { value: true })

    const byGame = await listVotes(voter.id, { search: title('Zelda') })
    const other = await listVotes(voter.id, { search: title('Metroid') })

    expect(
      byGame.items.map((item) => item.game.title).toSorted((a, b) => a.localeCompare(b)),
    ).toEqual([title('Zelda'), title('Zelda PC')])
    expect(byGame.pagination.total).toBe(2)
    expect(other.items).toEqual([])
  })

  it('sorts both kinds together by title', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Zelda', { value: true })
    await castTitled(voter.id, null, 'Mario', { value: true })
    await castPcTitled(voter.id, null, 'Doom', { value: true })

    const result = await listVotes(voter.id, { sortField: 'listingTitle', sortDirection: 'asc' })

    expect(result.items.map((item) => item.game.title)).toEqual([
      title('Doom'),
      title('Mario'),
      title('Zelda'),
    ])
  })

  it('sorts both kinds together by vote value', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Mario', { value: false })
    await castPcTitled(voter.id, null, 'Doom', { value: true })

    const result = await listVotes(voter.id, { sortField: 'value', sortDirection: 'desc' })

    expect(result.items.map((item) => item.value)).toEqual([true, false])
  })

  it('keeps handheld votes first when both kinds have the same timestamp', async () => {
    const voter = await fixtures.createUser()
    const spec = { value: true, createdAt: minutesAgo(1) }
    const pc = await castPcTitled(voter.id, null, 'Doom', spec)
    const handheld = await castTitled(voter.id, null, 'Mario', spec)

    const result = await listVotes(voter.id)

    expect(result.items.map((item) => item.id)).toEqual([handheld.id, pc.id])
  })

  describe.each(kinds)('$kind votes', ({ kind, cast: castVote }) => {
    it('describes each vote with its report, game and author', async () => {
      const voter = await fixtures.createUser()
      const author = await fixtures.createUser({ name: 'Alice' })
      const createdAt = new Date('2025-06-01T12:00:00Z')
      const vote = await castVote(voter.id, author.id, 'Mario', { value: true, createdAt })

      const result = await listVotes(voter.id)

      expect(result.items).toEqual([
        {
          id: vote.id,
          value: true,
          createdAt,
          nullifiedAt: null,
          type: kind,
          listingId: 'listingId' in vote ? vote.listingId : vote.pcListingId,
          game: { title: title('Mario'), boxartUrl: null, imageUrl: null, bannerUrl: null },
          hardware: expect.any(String),
          emulator: expect.any(String),
          authorId: author.id,
          authorName: 'Alice',
        },
      ])
    })

    it('pages through the combined list', async () => {
      const voter = await fixtures.createUser()
      const cast = []
      for (let index = 0; index < 5; index += 1) {
        cast.push(
          await castVote(voter.id, null, `Game ${index}`, {
            value: true,
            createdAt: minutesAgo(50 - index),
          }),
        )
      }

      const result = await listVotes(voter.id, { page: 2, limit: 2 })

      expect(result.items.map((item) => item.id)).toEqual([cast[2]?.id, cast[1]?.id])
      expect(result.pagination).toMatchObject({ page: 2, total: 5 })
    })
  })

  it('pages a mix of both kinds, newest first', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Delta', { value: true, createdAt: minutesAgo(10) })
    await castPcTitled(voter.id, null, 'Alpha', { value: false, createdAt: minutesAgo(8) })
    await castTitled(voter.id, null, 'Charlie', { value: true, createdAt: minutesAgo(6) })
    await castPcTitled(voter.id, null, 'Bravo', { value: false, createdAt: minutesAgo(4) })
    await castPcTitled(voter.id, null, 'Echo', { value: true, createdAt: minutesAgo(2) })

    const first = await listVotes(voter.id, { limit: 2 })
    const third = await listVotes(voter.id, { limit: 2, page: 3 })

    expect(first.items.map((item) => item.game.title)).toEqual([title('Echo'), title('Bravo')])
    expect(first.pagination).toMatchObject({ total: 5, pages: 3 })
    expect(third.items.map((item) => item.game.title)).toEqual([title('Delta')])
    expect(third.pagination).toMatchObject({ hasNextPage: false, hasPreviousPage: true })
  })

  it('filters a mix of both kinds by vote direction', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Delta', { value: true, createdAt: minutesAgo(10) })
    await castPcTitled(voter.id, null, 'Alpha', { value: false, createdAt: minutesAgo(8) })
    await castPcTitled(voter.id, null, 'Echo', { value: true, createdAt: minutesAgo(2) })

    const up = await listVotes(voter.id, { voteType: 'up' })

    expect(up.items.map((item) => item.game.title)).toEqual([title('Echo'), title('Delta')])
    expect(up.pagination.total).toBe(2)
  })

  it('sorts both kinds together by vote value, downvotes first when ascending', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Mario', { value: true })
    await castPcTitled(voter.id, null, 'Doom', { value: false })

    const result = await listVotes(voter.id, { sortField: 'value', sortDirection: 'asc' })

    expect(result.items.map((item) => item.value)).toEqual([false, true])
  })

  it.each(kinds)(
    'pages $kind votes alone and sorts them by title across pages',
    async ({ kind: listingType, cast }) => {
      const voter = await fixtures.createUser()
      const otherCast = listingType === 'pc' ? castTitled : castPcTitled
      for (const name of ['Charlie', 'Alpha', 'Delta', 'Bravo', 'Echo']) {
        await cast(voter.id, null, name, { value: true })
      }
      await otherCast(voter.id, null, 'Foxtrot', { value: true })
      const options = {
        listingType,
        sortField: 'listingTitle',
        sortDirection: 'asc',
        limit: 2,
      } satisfies Partial<GetUserVotesInput>

      const first = await listVotes(voter.id, options)
      const second = await listVotes(voter.id, { ...options, page: 2 })

      expect(first.items.map((item) => item.game.title)).toEqual([title('Alpha'), title('Bravo')])
      expect(second.items.map((item) => item.game.title)).toEqual([
        title('Charlie'),
        title('Delta'),
      ])
      expect(second.items.every((item) => item.type === listingType)).toBe(true)
      expect(second.pagination).toMatchObject({
        total: 5,
        pages: 3,
        hasNextPage: true,
        hasPreviousPage: true,
      })
    },
  )

  it('reports a vote on a report without an author', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Mario', { value: true })
    await castPcTitled(voter.id, null, 'Doom', { value: true })

    const result = await listVotes(voter.id)

    expect(result.items).toHaveLength(2)
    for (const item of result.items) {
      expect(item).toMatchObject({ authorId: null, authorName: null })
    }
  })
})

describe('listing votes on an author’s reports', () => {
  async function setup() {
    const [author, voterA, voterB, voterC] = await Promise.all([
      fixtures.createUser(),
      fixtures.createUser({ name: 'Voter A' }),
      fixtures.createUser({ name: 'Voter B' }),
      fixtures.createUser({ name: 'Voter C' }),
    ])
    return { author, voterA, voterB, voterC }
  }

  function listOnAuthor(
    authorId: string,
    extra: { voterId?: string; limit?: number; page?: number } = {},
  ) {
    return getVotesOnAuthorListings(db, { authorId, page: 1, limit: 10, ...extra })
  }

  it('combines handheld and PC votes of the same voter', async () => {
    const { author, voterA } = await setup()
    const handheld = await castTitled(voterA.id, author.id, 'Mario', {
      value: true,
      createdAt: minutesAgo(2),
    })
    const pc = await castPcTitled(voterA.id, author.id, 'Doom', {
      value: false,
      createdAt: minutesAgo(1),
    })

    const result = await listOnAuthor(author.id)

    expect(result.items).toHaveLength(1)
    const [voter] = result.items
    expect(voter).toMatchObject({ totalVotes: 2, upvotes: 1, downvotes: 1 })
    expect(voter?.votes.map((vote) => vote.id)).toEqual([handheld.id, pc.id])
    expect(voter?.votes.map((vote) => vote.type).toSorted()).toEqual(['handheld', 'pc'])
    expect(voter?.votes.map((vote) => vote.game.title).toSorted()).toEqual([
      title('Doom'),
      title('Mario'),
    ])
  })

  describe.each(kinds)('$kind reports', ({ cast, castVotes, markNullified }) => {
    it('groups votes by voter and counts upvotes and downvotes', async () => {
      const { author, voterA, voterB } = await setup()
      await castVotes(voterA.id, author.id, [{ value: true }, { value: false }])
      await castVotes(voterB.id, author.id, [{ value: false }])

      const result = await listOnAuthor(author.id)

      expect(result.items).toHaveLength(2)
      expect(result.items.find((item) => item.voterId === voterA.id)).toMatchObject({
        voterName: 'Voter A',
        totalVotes: 2,
        upvotes: 1,
        downvotes: 1,
      })
      expect(result.items.find((item) => item.voterId === voterB.id)).toMatchObject({
        totalVotes: 1,
        upvotes: 0,
        downvotes: 1,
      })
    })

    it('lists the voters with the most downvotes first', async () => {
      const { author, voterA, voterB } = await setup()
      await castVotes(voterA.id, author.id, [{ value: true }])
      await castVotes(voterB.id, author.id, [{ value: false }, { value: false }])

      const result = await listOnAuthor(author.id)

      expect(result.items.map((item) => item.voterId)).toEqual([voterB.id, voterA.id])
    })

    it('counts the votes of all voters, not only of the page', async () => {
      const { author, voterA, voterB } = await setup()
      await castVotes(voterA.id, author.id, [{ value: true }])
      await castVotes(voterB.id, author.id, [{ value: false }, { value: false }])

      const result = await listOnAuthor(author.id, { limit: 1 })

      expect(result.summary).toEqual({
        totalVotes: 3,
        upvotes: 1,
        downvotes: 2,
        largestVoterVotes: 2,
      })
    })

    it('pages the voters', async () => {
      const { author, voterA, voterB, voterC } = await setup()
      for (const voter of [voterA, voterB, voterC]) {
        await castVotes(voter.id, author.id, [{ value: false }])
      }

      const result = await listOnAuthor(author.id, { limit: 2 })

      expect(result.items).toHaveLength(2)
      expect(result.pagination).toMatchObject({ total: 3, pages: 2 })

      const second = await listOnAuthor(author.id, { limit: 2, page: 2 })

      expect(second.items).toHaveLength(1)
      expect(second.pagination).toMatchObject({ total: 3, pages: 2, hasNextPage: false })
    })

    it('narrows to one voter', async () => {
      const { author, voterA, voterB } = await setup()
      await castVotes(voterA.id, author.id, [{ value: true }])
      await castVotes(voterB.id, author.id, [{ value: false }])

      const result = await listOnAuthor(author.id, { voterId: voterB.id })

      expect(result.items.map((item) => item.voterId)).toEqual([voterB.id])
    })

    it('ignores nullified votes and votes on other authors', async () => {
      const { author, voterA, voterB } = await setup()
      await cast(voterA.id, voterB.id, 'Mario', { value: false })
      const nullified = await cast(voterA.id, author.id, 'Zelda', { value: false })
      await markNullified({ id: nullified.id })

      const result = await listOnAuthor(author.id)

      expect(result.items).toHaveLength(0)
      expect(result.pagination.total).toBe(0)
    })

    it('counts only the active votes of a voter who also has nullified ones', async () => {
      const { author, voterA } = await setup()
      await cast(voterA.id, author.id, 'Mario', { value: true })
      const nullified = await cast(voterA.id, author.id, 'Zelda', { value: true })
      await markNullified({ id: nullified.id })

      const result = await listOnAuthor(author.id)

      expect(result.items).toHaveLength(1)
      expect(result.items[0]).toMatchObject({ totalVotes: 1, upvotes: 1, downvotes: 0 })
      expect(result.items[0]?.votes).toHaveLength(1)
    })
  })
})

describe('analysing voting patterns', () => {
  it('returns an empty analysis for a user without votes', async () => {
    const voter = await fixtures.createUser()

    expect(await analyzeVotePatterns(db, voter.id)).toEqual({
      summary: {
        totalVotes: 0,
        upvotes: 0,
        downvotes: 0,
        nullifiedVotes: 0,
        downvotePercentage: 0,
        votesLast24h: 0,
        votesLast7d: 0,
        averageVotesPerDay: 0,
      },
      targetedAuthors: [],
      flags: [],
    })
  })

  it('flags a five-minute burst split across both kinds', async () => {
    const voter = await fixtures.createUser()
    const start = Date.now() - 6 * MINUTE
    const burst = votes(11, (index) => ({
      value: true,
      createdAt: new Date(start + index * 30_000),
    }))
    await fixtures.castPcVotes(voter.id, null, burst.slice(0, 5))
    await fixtures.castHandheldVotes(voter.id, null, burst.slice(5))

    const result = await analyzeVotePatterns(db, voter.id)

    expect(result.flags).toEqual([
      {
        type: 'RAPID_VOTING',
        severity: 'medium',
        description: '11 votes within a 5-minute window',
      },
    ])
  })

  it('counts handheld and PC votes together', async () => {
    const voter = await fixtures.createUser()
    const author = await fixtures.createUser()
    await fixtures.castHandheldVotes(voter.id, author.id, [{ value: true }])
    await fixtures.castPcVotes(voter.id, author.id, [{ value: false }])

    const result = await analyzeVotePatterns(db, voter.id)

    expect(result.summary).toMatchObject({ totalVotes: 2, upvotes: 1, downvotes: 1 })
    expect(result.targetedAuthors).toEqual([
      {
        authorId: author.id,
        authorName: author.name,
        totalVotes: 2,
        downvotes: 1,
        concentration: 100,
      },
    ])
  })
})

describe.each(kinds)('analysing $kind voting patterns', ({ castVotes, markNullified }) => {
  function flagsOf(result: Awaited<ReturnType<typeof analyzeVotePatterns>>, type: string) {
    return result.flags.find((flag) => flag.type === type)
  }

  async function authors(count: number) {
    return Promise.all(Array.from({ length: count }, () => fixtures.createUser()))
  }

  it('summarises the votes', async () => {
    const voter = await fixtures.createUser()
    await castVotes(voter.id, null, [
      { value: true, createdAt: new Date(Date.now() - DAY / 2) },
      { value: true, createdAt: new Date(Date.now() - 3 * DAY) },
      { value: false, createdAt: new Date(Date.now() - DAY / 2) },
    ])

    const { summary } = await analyzeVotePatterns(db, voter.id)

    expect(summary).toMatchObject({
      totalVotes: 3,
      upvotes: 2,
      downvotes: 1,
      votesLast24h: 2,
      votesLast7d: 3,
    })
    expect(summary.downvotePercentage).toBeCloseTo(33.33, 1)
  })

  it('does not count nullified votes', async () => {
    const voter = await fixtures.createUser()
    await castVotes(voter.id, null, [{ value: true }, { value: true }])
    await markNullified({ userId: voter.id })

    const { summary } = await analyzeVotePatterns(db, voter.id)
    expect(summary.totalVotes).toBe(0)
    expect(summary.nullifiedVotes).toBe(2)
  })

  it('averages votes over the days since the first vote', async () => {
    const voter = await fixtures.createUser()
    await castVotes(voter.id, null, [
      { value: true, createdAt: new Date(Date.now() - 2 * DAY) },
      { value: true },
    ])

    const { summary } = await analyzeVotePatterns(db, voter.id)

    expect(summary.averageVotesPerDay).toBeCloseTo(1, 1)
  })

  it('averages over at least one day', async () => {
    const voter = await fixtures.createUser()
    await castVotes(
      voter.id,
      null,
      votes(3, (index) => ({ value: true, createdAt: minutesAgo(index) })),
    )

    expect((await analyzeVotePatterns(db, voter.id)).summary.averageVotesPerDay).toBe(3)
  })

  describe('rapid voting', () => {
    it.each([
      { count: 10, severity: undefined },
      { count: 11, severity: 'medium' },
      { count: 20, severity: 'medium' },
      { count: 21, severity: 'high' },
    ])('rates $count votes in five minutes as $severity', async (scenario) => {
      const voter = await fixtures.createUser()
      const start = Date.now() - scenario.count * 6_000
      await castVotes(
        voter.id,
        null,
        votes(scenario.count, (index) => ({
          value: true,
          createdAt: new Date(start + index * 6_000),
        })),
      )

      const flag = flagsOf(await analyzeVotePatterns(db, voter.id), 'RAPID_VOTING')

      expect(flag).toEqual(
        scenario.severity && {
          type: 'RAPID_VOTING',
          severity: scenario.severity,
          description: `${scenario.count} votes within a 5-minute window`,
        },
      )
    })

    it('does not flag votes spread over hours', async () => {
      const voter = await fixtures.createUser()
      await castVotes(
        voter.id,
        null,
        votes(12, (index) => ({ value: true, createdAt: minutesAgo(index * 60 + 1) })),
      )

      expect(flagsOf(await analyzeVotePatterns(db, voter.id), 'RAPID_VOTING')).toBeUndefined()
    })
  })

  describe('single author targeting', () => {
    it('flags when more than half of the downvotes hit one author', async () => {
      const voter = await fixtures.createUser()
      const [target, other] = await authors(2)
      await castVotes(voter.id, target?.id ?? null, [
        { value: false },
        { value: false },
        { value: true },
      ])
      await castVotes(voter.id, other?.id ?? null, [{ value: false }])

      const flag = flagsOf(await analyzeVotePatterns(db, voter.id), 'SINGLE_AUTHOR_TARGETING')

      expect(flag).toMatchObject({ severity: 'medium' })
      expect(flag?.description).toContain(target?.name ?? '')
      expect(flag?.description).toContain('(2/3)')
    })

    it('rates more than 80 percent as high severity', async () => {
      const voter = await fixtures.createUser()
      const [target, other] = await authors(2)
      await castVotes(
        voter.id,
        target?.id ?? null,
        votes(9, () => ({ value: false })),
      )
      await castVotes(voter.id, other?.id ?? null, [{ value: false }])

      expect(
        flagsOf(await analyzeVotePatterns(db, voter.id), 'SINGLE_AUTHOR_TARGETING')?.severity,
      ).toBe('high')
    })

    it('names the share of downvotes aimed at the author', async () => {
      const voter = await fixtures.createUser()
      const target = await fixtures.createUser({ name: 'the target' })
      await castVotes(
        voter.id,
        target.id,
        votes(3, () => ({ value: false })),
      )
      await castVotes(
        voter.id,
        null,
        votes(2, () => ({ value: false })),
      )

      expect(flagsOf(await analyzeVotePatterns(db, voter.id), 'SINGLE_AUTHOR_TARGETING')).toEqual({
        type: 'SINGLE_AUTHOR_TARGETING',
        severity: 'medium',
        description: '60% of downvotes target the target (3/5)',
      })
    })

    it('does not flag an even split between two authors', async () => {
      const voter = await fixtures.createUser()
      const [first, second] = await authors(2)
      await castVotes(
        voter.id,
        first?.id ?? null,
        votes(2, () => ({ value: false })),
      )
      await castVotes(
        voter.id,
        second?.id ?? null,
        votes(2, () => ({ value: false })),
      )

      expect(
        flagsOf(await analyzeVotePatterns(db, voter.id), 'SINGLE_AUTHOR_TARGETING'),
      ).toBeUndefined()
    })

    it('does not flag two downvotes or fewer', async () => {
      const voter = await fixtures.createUser()
      const [target] = await authors(1)
      await castVotes(voter.id, target?.id ?? null, [{ value: false }, { value: false }])

      expect(
        flagsOf(await analyzeVotePatterns(db, voter.id), 'SINGLE_AUTHOR_TARGETING'),
      ).toBeUndefined()
    })
  })

  describe('all downvotes', () => {
    it('flags above 90 percent downvotes but not at 85 percent', async () => {
      const lowShare = await fixtures.createUser()
      await castVotes(lowShare.id, null, [...votes(6, () => ({ value: false })), { value: true }])
      const highShare = await fixtures.createUser()
      await castVotes(highShare.id, null, [...votes(10, () => ({ value: false })), { value: true }])

      expect(flagsOf(await analyzeVotePatterns(db, lowShare.id), 'ALL_DOWNVOTES')).toBeUndefined()
      expect(flagsOf(await analyzeVotePatterns(db, highShare.id), 'ALL_DOWNVOTES')).toEqual({
        type: 'ALL_DOWNVOTES',
        severity: 'medium',
        description: '91% of all votes are downvotes (10/11)',
      })
    })

    it('does not flag exactly 90 percent downvotes', async () => {
      const voter = await fixtures.createUser()
      await castVotes(voter.id, null, [...votes(9, () => ({ value: false })), { value: true }])

      expect(flagsOf(await analyzeVotePatterns(db, voter.id), 'ALL_DOWNVOTES')).toBeUndefined()
    })

    it('rates more than 95 percent as high severity', async () => {
      const voter = await fixtures.createUser()
      await castVotes(voter.id, null, [...votes(20, () => ({ value: false })), { value: true }])

      expect(flagsOf(await analyzeVotePatterns(db, voter.id), 'ALL_DOWNVOTES')?.severity).toBe(
        'high',
      )
    })

    it('does not flag five votes or fewer', async () => {
      const voter = await fixtures.createUser()
      await castVotes(
        voter.id,
        null,
        votes(5, () => ({ value: false })),
      )

      expect(flagsOf(await analyzeVotePatterns(db, voter.id), 'ALL_DOWNVOTES')).toBeUndefined()
    })
  })

  describe('high volume', () => {
    it.each([
      { count: 30, severity: undefined },
      { count: 31, severity: 'medium' },
      { count: 50, severity: 'medium' },
      { count: 51, severity: 'high' },
    ])('rates $count votes in a day as $severity', async (scenario) => {
      const voter = await fixtures.createUser()
      await castVotes(
        voter.id,
        null,
        votes(scenario.count, (index) => ({ value: true, createdAt: minutesAgo(index * 25) })),
      )

      const flag = flagsOf(await analyzeVotePatterns(db, voter.id), 'HIGH_VOLUME')

      expect(flag).toEqual(
        scenario.severity && {
          type: 'HIGH_VOLUME',
          severity: scenario.severity,
          description: `${scenario.count} votes in the last 24 hours`,
        },
      )
    })
  })

  it('raises several flags for one burst of downvotes on one author', async () => {
    const voter = await fixtures.createUser()
    const [target] = await authors(1)
    const start = Date.now() - 55 * 5_000
    await castVotes(
      voter.id,
      target?.id ?? null,
      votes(55, (index) => ({ value: false, createdAt: new Date(start + index * 5_000) })),
    )

    const result = await analyzeVotePatterns(db, voter.id)

    expect(result.flags.map((flag) => flag.type).toSorted()).toEqual([
      'ALL_DOWNVOTES',
      'HIGH_VOLUME',
      'RAPID_VOTING',
      'SINGLE_AUTHOR_TARGETING',
    ])
  })

  describe('targeted authors', () => {
    it('lists at most 20 authors', async () => {
      const voter = await fixtures.createUser()
      for (const author of await authors(25)) {
        await castVotes(voter.id, author.id, [{ value: false }])
      }

      expect((await analyzeVotePatterns(db, voter.id)).targetedAuthors).toHaveLength(20)
    })

    it('orders authors by downvotes and gives each one’s share of all votes', async () => {
      const voter = await fixtures.createUser()
      const [liked, disliked] = await authors(2)
      await castVotes(voter.id, liked?.id ?? null, [{ value: true }, { value: true }])
      await castVotes(voter.id, disliked?.id ?? null, [{ value: false }])

      const { targetedAuthors } = await analyzeVotePatterns(db, voter.id)

      expect(targetedAuthors.map((author) => author.authorId)).toEqual([disliked?.id, liked?.id])
      expect(targetedAuthors[1]?.concentration).toBeCloseTo(66.67, 1)
    })

    it('leaves out reports without an author', async () => {
      const voter = await fixtures.createUser()
      const [author] = await authors(1)
      await castVotes(voter.id, null, [{ value: true }])
      await castVotes(voter.id, author?.id ?? null, [{ value: false }])

      const result = await analyzeVotePatterns(db, voter.id)

      expect(result.summary.totalVotes).toBe(2)
      expect(result.targetedAuthors.map((entry) => entry.authorId)).toEqual([author?.id])
    })
  })
})
