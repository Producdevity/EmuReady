import { afterAll, describe, expect, it } from 'vitest'
import { type GetUserVotesInput } from '@/schemas/voteInvestigation'
import {
  analyzeVotePatterns,
  getUserVotes,
  getVotesOnAuthorListings,
} from '@/server/services/vote-investigation.service'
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

    const hidden = await listVotes(voter.id)
    const included = await listVotes(voter.id, { includeNullified: true })

    expect(hidden.items.map((item) => item.id)).not.toContain(nullified.id)
    expect(hidden.pagination.total).toBe(1)
    expect(included.items).toHaveLength(2)
    expect(included.items.find((item) => item.id === nullified.id)?.nullifiedAt).toBeInstanceOf(
      Date,
    )
  })

  it('sorts both kinds together by title', async () => {
    const voter = await fixtures.createUser()
    await castTitled(voter.id, null, 'Zelda', { value: true })
    await castTitled(voter.id, null, 'Mario', { value: true })
    await castPcTitled(voter.id, null, 'Doom', { value: true })

    const result = await listVotes(voter.id, { sortField: 'listingTitle', sortDirection: 'asc' })

    expect(result.items.map((item) => item.listingTitle)).toEqual([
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

  it('describes each vote with its report, game and author', async () => {
    const voter = await fixtures.createUser()
    const author = await fixtures.createUser({ name: 'Alice' })
    const createdAt = new Date('2025-06-01T12:00:00Z')
    const vote = await castTitled(voter.id, author.id, 'Mario', { value: true, createdAt })

    const result = await listVotes(voter.id)

    expect(result.items).toEqual([
      {
        id: vote.id,
        value: true,
        createdAt,
        nullifiedAt: null,
        type: 'handheld',
        listingId: vote.listingId,
        listingTitle: title('Mario'),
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
        await castTitled(voter.id, null, `Game ${index}`, {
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

  function listOnAuthor(authorId: string, extra: { voterId?: string; limit?: number } = {}) {
    return getVotesOnAuthorListings(db, { authorId, page: 1, limit: 10, ...extra })
  }

  it('groups votes by voter and counts upvotes and downvotes', async () => {
    const { author, voterA, voterB } = await setup()
    await fixtures.castHandheldVotes(voterA.id, author.id, [{ value: true }, { value: false }])
    await fixtures.castHandheldVotes(voterB.id, author.id, [{ value: false }])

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
    await fixtures.castHandheldVotes(voterA.id, author.id, [{ value: true }])
    await fixtures.castHandheldVotes(voterB.id, author.id, [{ value: false }, { value: false }])

    const result = await listOnAuthor(author.id)

    expect(result.items.map((item) => item.voterId)).toEqual([voterB.id, voterA.id])
  })

  it('pages the voters', async () => {
    const { author, voterA, voterB, voterC } = await setup()
    for (const voter of [voterA, voterB, voterC]) {
      await fixtures.castHandheldVotes(voter.id, author.id, [{ value: false }])
    }

    const result = await listOnAuthor(author.id, { limit: 2 })

    expect(result.items).toHaveLength(2)
    expect(result.pagination).toMatchObject({ total: 3, pages: 2 })
  })

  it('narrows to one voter', async () => {
    const { author, voterA, voterB } = await setup()
    await fixtures.castHandheldVotes(voterA.id, author.id, [{ value: true }])
    await fixtures.castHandheldVotes(voterB.id, author.id, [{ value: false }])

    const result = await listOnAuthor(author.id, { voterId: voterB.id })

    expect(result.items.map((item) => item.voterId)).toEqual([voterB.id])
  })

  it('combines handheld and PC votes of the same voter', async () => {
    const { author, voterA } = await setup()
    await castTitled(voterA.id, author.id, 'Mario', { value: true })
    await castPcTitled(voterA.id, author.id, 'Doom', { value: false })

    const result = await listOnAuthor(author.id)

    expect(result.items).toHaveLength(1)
    const [voter] = result.items
    expect(voter).toMatchObject({ totalVotes: 2, upvotes: 1, downvotes: 1 })
    expect(voter?.votes.map((vote) => vote.type).toSorted()).toEqual(['handheld', 'pc'])
    expect(voter?.votes.map((vote) => vote.listingTitle).toSorted()).toEqual([
      title('Doom'),
      title('Mario'),
    ])
  })

  it('ignores nullified votes and votes on other authors', async () => {
    const { author, voterA, voterB } = await setup()
    await castTitled(voterA.id, voterB.id, 'Mario', { value: false })
    const nullified = await castTitled(voterA.id, author.id, 'Zelda', { value: false })
    await db.vote.update({ where: { id: nullified.id }, data: { nullifiedAt: new Date() } })

    const result = await listOnAuthor(author.id)

    expect(result.items).toHaveLength(0)
    expect(result.pagination.total).toBe(0)
  })
})

describe('analysing voting patterns', () => {
  function flagsOf(result: Awaited<ReturnType<typeof analyzeVotePatterns>>, type: string) {
    return result.flags.find((flag) => flag.type === type)
  }

  async function authors(count: number) {
    return Promise.all(Array.from({ length: count }, () => fixtures.createUser()))
  }

  it('summarises the votes', async () => {
    const voter = await fixtures.createUser()
    await fixtures.castHandheldVotes(voter.id, null, [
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

  it('returns an empty analysis for a user without votes', async () => {
    const voter = await fixtures.createUser()

    expect(await analyzeVotePatterns(db, voter.id)).toEqual({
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

  it('does not count nullified votes', async () => {
    const voter = await fixtures.createUser()
    await fixtures.castHandheldVotes(voter.id, null, [{ value: true }, { value: true }])
    await db.vote.updateMany({ where: { userId: voter.id }, data: { nullifiedAt: new Date() } })

    expect((await analyzeVotePatterns(db, voter.id)).summary.totalVotes).toBe(0)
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

  it('averages votes over the days since the first vote', async () => {
    const voter = await fixtures.createUser()
    await fixtures.castHandheldVotes(voter.id, null, [
      { value: true, createdAt: new Date(Date.now() - 2 * DAY) },
      { value: true },
    ])

    const { summary } = await analyzeVotePatterns(db, voter.id)

    expect(summary.averageVotesPerDay).toBeCloseTo(1, 1)
  })

  describe('rapid voting', () => {
    it('flags more than 10 votes within 5 minutes', async () => {
      const voter = await fixtures.createUser()
      const start = Date.now() - 12 * 20_000
      await fixtures.castHandheldVotes(
        voter.id,
        null,
        votes(12, (index) => ({ value: true, createdAt: new Date(start + index * 20_000) })),
      )

      const flag = flagsOf(await analyzeVotePatterns(db, voter.id), 'RAPID_VOTING')

      expect(flag).toMatchObject({ severity: 'medium' })
      expect(flag?.description).toContain('12 votes')
    })

    it('rates more than 20 votes in the window as high severity', async () => {
      const voter = await fixtures.createUser()
      const start = Date.now() - 25 * 10_000
      await fixtures.castHandheldVotes(
        voter.id,
        null,
        votes(25, (index) => ({ value: true, createdAt: new Date(start + index * 10_000) })),
      )

      expect(flagsOf(await analyzeVotePatterns(db, voter.id), 'RAPID_VOTING')?.severity).toBe(
        'high',
      )
    })

    it('does not flag votes spread over hours', async () => {
      const voter = await fixtures.createUser()
      await fixtures.castHandheldVotes(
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
      await fixtures.castHandheldVotes(voter.id, target?.id ?? null, [
        { value: false },
        { value: false },
        { value: true },
      ])
      await fixtures.castHandheldVotes(voter.id, other?.id ?? null, [{ value: false }])

      const flag = flagsOf(await analyzeVotePatterns(db, voter.id), 'SINGLE_AUTHOR_TARGETING')

      expect(flag).toMatchObject({ severity: 'medium' })
      expect(flag?.description).toContain(target?.name ?? '')
      expect(flag?.description).toContain('(2/3)')
    })

    it('rates more than 80 percent as high severity', async () => {
      const voter = await fixtures.createUser()
      const [target, other] = await authors(2)
      await fixtures.castHandheldVotes(
        voter.id,
        target?.id ?? null,
        votes(9, () => ({ value: false })),
      )
      await fixtures.castHandheldVotes(voter.id, other?.id ?? null, [{ value: false }])

      expect(
        flagsOf(await analyzeVotePatterns(db, voter.id), 'SINGLE_AUTHOR_TARGETING')?.severity,
      ).toBe('high')
    })

    it('does not flag two downvotes or fewer', async () => {
      const voter = await fixtures.createUser()
      const [target] = await authors(1)
      await fixtures.castHandheldVotes(voter.id, target?.id ?? null, [
        { value: false },
        { value: false },
      ])

      expect(
        flagsOf(await analyzeVotePatterns(db, voter.id), 'SINGLE_AUTHOR_TARGETING'),
      ).toBeUndefined()
    })
  })

  describe('all downvotes', () => {
    it('flags above 90 percent downvotes but not at 85 percent', async () => {
      const lowShare = await fixtures.createUser()
      await fixtures.castHandheldVotes(lowShare.id, null, [
        ...votes(6, () => ({ value: false })),
        { value: true },
      ])
      const highShare = await fixtures.createUser()
      await fixtures.castHandheldVotes(highShare.id, null, [
        ...votes(10, () => ({ value: false })),
        { value: true },
      ])

      expect(flagsOf(await analyzeVotePatterns(db, lowShare.id), 'ALL_DOWNVOTES')).toBeUndefined()
      expect(flagsOf(await analyzeVotePatterns(db, highShare.id), 'ALL_DOWNVOTES')).toMatchObject({
        severity: 'medium',
      })
    })

    it('rates more than 95 percent as high severity', async () => {
      const voter = await fixtures.createUser()
      await fixtures.castHandheldVotes(voter.id, null, [
        ...votes(20, () => ({ value: false })),
        { value: true },
      ])

      expect(flagsOf(await analyzeVotePatterns(db, voter.id), 'ALL_DOWNVOTES')?.severity).toBe(
        'high',
      )
    })

    it('does not flag five votes or fewer', async () => {
      const voter = await fixtures.createUser()
      await fixtures.castHandheldVotes(
        voter.id,
        null,
        votes(5, () => ({ value: false })),
      )

      expect(flagsOf(await analyzeVotePatterns(db, voter.id), 'ALL_DOWNVOTES')).toBeUndefined()
    })
  })

  describe('high volume', () => {
    it('flags more than 30 votes in 24 hours', async () => {
      const voter = await fixtures.createUser()
      await fixtures.castHandheldVotes(
        voter.id,
        null,
        votes(35, (index) => ({ value: true, createdAt: minutesAgo(index * 10) })),
      )

      const flag = flagsOf(await analyzeVotePatterns(db, voter.id), 'HIGH_VOLUME')

      expect(flag).toMatchObject({ severity: 'medium' })
      expect(flag?.description).toContain('35 votes')
    })

    it('rates more than 50 votes as high severity', async () => {
      const voter = await fixtures.createUser()
      await fixtures.castHandheldVotes(
        voter.id,
        null,
        votes(55, (index) => ({ value: true, createdAt: minutesAgo(index * 5) })),
      )

      expect(flagsOf(await analyzeVotePatterns(db, voter.id), 'HIGH_VOLUME')?.severity).toBe('high')
    })
  })

  it('raises several flags for one burst of downvotes on one author', async () => {
    const voter = await fixtures.createUser()
    const [target] = await authors(1)
    const start = Date.now() - 55 * 5_000
    await fixtures.castHandheldVotes(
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
        await fixtures.castHandheldVotes(voter.id, author.id, [{ value: false }])
      }

      expect((await analyzeVotePatterns(db, voter.id)).targetedAuthors).toHaveLength(20)
    })

    it('orders authors by downvotes and gives each one’s share of all votes', async () => {
      const voter = await fixtures.createUser()
      const [liked, disliked] = await authors(2)
      await fixtures.castHandheldVotes(voter.id, liked?.id ?? null, [
        { value: true },
        { value: true },
      ])
      await fixtures.castHandheldVotes(voter.id, disliked?.id ?? null, [{ value: false }])

      const { targetedAuthors } = await analyzeVotePatterns(db, voter.id)

      expect(targetedAuthors.map((author) => author.authorId)).toEqual([disliked?.id, liked?.id])
      expect(targetedAuthors[1]?.concentration).toBeCloseTo(66.67, 1)
    })

    it('leaves out reports without an author', async () => {
      const voter = await fixtures.createUser()
      const [author] = await authors(1)
      await fixtures.castHandheldVotes(voter.id, null, [{ value: true }])
      await fixtures.castHandheldVotes(voter.id, author?.id ?? null, [{ value: false }])

      const result = await analyzeVotePatterns(db, voter.id)

      expect(result.summary.totalVotes).toBe(2)
      expect(result.targetedAuthors.map((entry) => entry.authorId)).toEqual([author?.id])
    })
  })
})
