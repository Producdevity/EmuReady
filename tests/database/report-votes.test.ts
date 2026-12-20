import { afterAll, describe, expect, it, vi } from 'vitest'
import {
  nullifyUserVotes,
  restoreUserVotes,
} from '@/features/reports/votes/server/vote-nullification.service'
import { listingsRouter } from '@/server/api/routers/listings'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { pcListingsRouter } from '@/server/api/routers/pcListings'
import { NotificationEventType, NotificationSubjectType, Role, type User } from '@orm/client'
import { createVoteFixtures } from './vote.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createVoteFixtures('report-votes')
const { db } = fixtures

afterAll(fixtures.cleanup)

function context(user: User) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user.id,
    session: {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: Role.USER,
        permissions: [],
        showNsfw: false,
      },
    },
  }
}

const transports = [
  {
    name: 'web handheld',
    createReport: fixtures.createHandheldReport,
    subjectType: NotificationSubjectType.LISTING,
    vote: (user: User, reportId: string, value: boolean) =>
      listingsRouter.createCaller(context(user)).vote({ listingId: reportId, value }),
    counts: (reportId: string) =>
      db.listing.findUniqueOrThrow({ where: { id: reportId }, select: COUNTS }),
    storedVote: (userId: string, reportId: string) =>
      db.vote.findUnique({ where: { userId_listingId: { userId, listingId: reportId } } }),
  },
  {
    name: 'mobile handheld',
    createReport: fixtures.createHandheldReport,
    subjectType: NotificationSubjectType.LISTING,
    vote: (user: User, reportId: string, value: boolean) =>
      mobileListingsRouter.createCaller(context(user)).vote({ listingId: reportId, value }),
    counts: (reportId: string) =>
      db.listing.findUniqueOrThrow({ where: { id: reportId }, select: COUNTS }),
    storedVote: (userId: string, reportId: string) =>
      db.vote.findUnique({ where: { userId_listingId: { userId, listingId: reportId } } }),
  },
  {
    name: 'web pc',
    createReport: fixtures.createPcReport,
    subjectType: NotificationSubjectType.PC_LISTING,
    vote: (user: User, reportId: string, value: boolean) =>
      pcListingsRouter.createCaller(context(user)).vote({ pcListingId: reportId, value }),
    counts: (reportId: string) =>
      db.pcListing.findUniqueOrThrow({ where: { id: reportId }, select: COUNTS }),
    storedVote: (userId: string, reportId: string) =>
      db.pcListingVote.findUnique({
        where: { userId_pcListingId: { userId, pcListingId: reportId } },
      }),
  },
  {
    name: 'mobile pc',
    createReport: fixtures.createPcReport,
    subjectType: NotificationSubjectType.PC_LISTING,
    vote: (user: User, reportId: string, value: boolean) =>
      mobilePcListingsRouter.createCaller(context(user)).vote({ pcListingId: reportId, value }),
    counts: (reportId: string) =>
      db.pcListing.findUniqueOrThrow({ where: { id: reportId }, select: COUNTS }),
    storedVote: (userId: string, reportId: string) =>
      db.pcListingVote.findUnique({
        where: { userId_pcListingId: { userId, pcListingId: reportId } },
      }),
  },
]

const COUNTS = { upvoteCount: true, downvoteCount: true, voteCount: true } as const

describe.each(transports)('$name report votes', (transport) => {
  async function setup() {
    const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = (await transport.createReport(author.id)).id
    const vote = (value: boolean) => transport.vote(voter, reportId, value)
    const storedValue = async () => (await transport.storedVote(voter.id, reportId))?.value ?? null
    return { voter, author, reportId, vote, storedValue }
  }

  it('adds a vote, counts it and tells the author', async () => {
    const { voter, reportId, vote, storedValue } = await setup()

    await expect(vote(true)).resolves.toEqual({ userVote: true })

    expect(await storedValue()).toBe(true)
    expect(await transport.counts(reportId)).toEqual({
      upvoteCount: 1,
      downvoteCount: 0,
      voteCount: 1,
    })
    const events = await db.notificationEvent.findMany({
      where: { actorId: voter.id, subjectId: reportId },
      select: { type: true, subjectType: true },
    })
    expect(events).toEqual([
      { type: NotificationEventType.LISTING_VOTED, subjectType: transport.subjectType },
    ])
  })

  it('flips a vote without telling the author again', async () => {
    const { voter, reportId, vote, storedValue } = await setup()
    await vote(true)

    await expect(vote(false)).resolves.toEqual({ userVote: false })

    expect(await storedValue()).toBe(false)
    expect(await transport.counts(reportId)).toEqual({
      upvoteCount: 0,
      downvoteCount: 1,
      voteCount: 1,
    })
    expect(
      await db.notificationEvent.count({ where: { actorId: voter.id, subjectId: reportId } }),
    ).toBe(1)
  })

  it('removes a vote that is cast again', async () => {
    const { reportId, vote, storedValue } = await setup()
    await vote(false)

    await expect(vote(false)).resolves.toEqual({ userVote: null })

    expect(await storedValue()).toBeNull()
    expect(await transport.counts(reportId)).toEqual({
      upvoteCount: 0,
      downvoteCount: 0,
      voteCount: 0,
    })
  })

  it('refuses a banned voter before writing', async () => {
    const { voter, reportId, vote, storedValue } = await setup()
    await db.userBan.create({ data: { userId: voter.id, reason: 'Spam' } })

    await expect(vote(true)).rejects.toMatchObject({ code: 'FORBIDDEN' })

    expect(await storedValue()).toBeNull()
    expect(await transport.counts(reportId)).toMatchObject({ voteCount: 0 })
  })

  it('refuses a vote on a report whose author is banned, as if it did not exist', async () => {
    const { author, reportId, vote, storedValue } = await setup()
    await db.userBan.create({ data: { userId: author.id, reason: 'Spam' } })

    await expect(vote(true)).rejects.toMatchObject({ code: 'NOT_FOUND' })

    expect(await storedValue()).toBeNull()
    expect(await transport.counts(reportId)).toMatchObject({ voteCount: 0 })
  })

  it('refuses a vote on a missing report', async () => {
    const voter = await fixtures.createUser()

    await expect(
      transport.vote(voter, '00000000-0000-4000-a000-000000000000', true),
    ).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })

  it('refuses a new vote between block partners but lets an old vote be removed', async () => {
    const { voter, author, vote, storedValue } = await setup()
    await vote(true)
    await db.userBlock.create({ data: { blockerId: author.id, blockedId: voter.id } })

    await expect(vote(false)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(await storedValue()).toBe(true)

    await expect(vote(true)).resolves.toEqual({ userVote: null })
    expect(await storedValue()).toBeNull()
  })
  it('keeps a nullified vote locked and uncounted until it is restored', async () => {
    const { voter, reportId, vote } = await setup()
    const admin = await fixtures.createUser({ role: Role.ADMIN })
    await vote(true)
    await db.$transaction((tx) =>
      nullifyUserVotes(tx, {
        userId: voter.id,
        adminUserId: admin.id,
        reason: 'Spam voting',
        includeCommentVotes: false,
      }),
    )

    await expect(vote(true)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(vote(false)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(await transport.storedVote(voter.id, reportId)).toMatchObject({
      value: true,
      nullifiedAt: expect.any(Date),
    })
    expect(await transport.counts(reportId)).toMatchObject({ voteCount: 0 })

    await db.$transaction((tx) =>
      restoreUserVotes(tx, { userId: voter.id, adminUserId: admin.id, reason: 'Cleared' }),
    )
    expect(await transport.counts(reportId)).toEqual({
      upvoteCount: 1,
      downvoteCount: 0,
      voteCount: 1,
    })
  })
})

describe('mobile handheld userVote', () => {
  it('returns the caller’s current vote', async () => {
    const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = (await fixtures.createHandheldReport(author.id)).id
    const caller = mobileListingsRouter.createCaller(context(voter))

    await expect(caller.userVote({ listingId: reportId })).resolves.toBeNull()
    await caller.vote({ listingId: reportId, value: false })
    await expect(caller.userVote({ listingId: reportId })).resolves.toBe(false)
  })

  it('does not return a nullified vote', async () => {
    const [voter, author] = await Promise.all([fixtures.createUser(), fixtures.createUser()])
    const reportId = (await fixtures.createHandheldReport(author.id)).id
    const caller = mobileListingsRouter.createCaller(context(voter))
    await caller.vote({ listingId: reportId, value: true })
    await db.vote.updateMany({ where: { userId: voter.id }, data: { nullifiedAt: new Date() } })

    await expect(caller.userVote({ listingId: reportId })).resolves.toBeNull()
  })
})
