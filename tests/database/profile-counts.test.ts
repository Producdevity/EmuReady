import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { recountReportVotes } from '@/features/reports/votes/server/vote-counts'
import { GetUserByIdSchema } from '@/features/users/shared/user.schemas'
import { mobilePreferencesRouter } from '@/server/api/routers/mobile/preferences'
import { createUserService } from '@/server/api/users-composition'
import { type UserActor } from '@/server/auth/actor'
import { ApprovalStatus, Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('profile-counts')
const { db } = fixtures

afterAll(fixtures.cleanup)

type ReportKind = 'handheld' | 'pc'
type User = Awaited<ReturnType<typeof fixtures.createUser>>

function actor(user: User, showNsfw = false): UserActor {
  return { type: 'user', userId: user.id, role: user.role, permissions: [], showNsfw }
}

async function catalogTargets() {
  const catalog = await fixtures.createReportCatalog()
  const device = await fixtures.createDevice()
  const cpu = await fixtures.createCpu()
  return { catalog, deviceId: device.id, cpuId: cpu.id }
}

async function createReport(
  kind: ReportKind,
  authorId: string,
  status: ApprovalStatus,
  game: { id: string },
) {
  const { catalog, deviceId, cpuId } = await catalogTargets()
  const options = { authorId, status }
  return kind === 'handheld'
    ? fixtures.createListing(catalog, { gameId: game.id, deviceId }, options)
    : fixtures.createPcListing(catalog, { gameId: game.id, cpuId }, options)
}

async function vote(
  kind: ReportKind,
  userId: string,
  reportId: string,
  fields: { value?: boolean; nullifiedAt?: Date } = {},
) {
  const data = { userId, value: true, ...fields }
  return kind === 'handheld'
    ? db.vote.create({ data: { ...data, listingId: reportId } })
    : db.pcListingVote.create({ data: { ...data, pcListingId: reportId } })
}

describe.each<ReportKind>(['handheld', 'pc'])('web profile counts for %s reports', (kind) => {
  const countKey = kind === 'handheld' ? 'listings' : 'pcListings'
  let owner: User
  let stranger: User
  let moderator: User

  beforeAll(async () => {
    owner = await fixtures.createUser()
    stranger = await fixtures.createUser()
    moderator = await fixtures.createUser({ role: Role.MODERATOR })
    const otherAuthor = await fixtures.createUser()
    const game = await fixtures.createGame()
    const adultGame = await fixtures.createGame({ isErotic: true })

    await createReport(kind, owner.id, ApprovalStatus.APPROVED, game)
    await createReport(kind, owner.id, ApprovalStatus.APPROVED, adultGame)
    await createReport(kind, owner.id, ApprovalStatus.PENDING, game)
    await createReport(kind, owner.id, ApprovalStatus.REJECTED, game)

    const approvedByOther = await createReport(kind, otherAuthor.id, ApprovalStatus.APPROVED, game)
    const rejectedByOther = await createReport(kind, otherAuthor.id, ApprovalStatus.REJECTED, game)
    await vote(kind, owner.id, approvedByOther.id)
    await vote(kind, owner.id, rejectedByOther.id)

    await fixtures.createGame({ submittedBy: owner.id, status: ApprovalStatus.APPROVED })
    await fixtures.createGame({ submittedBy: owner.id, status: ApprovalStatus.PENDING })
    await fixtures.createGame({ submittedBy: owner.id, status: ApprovalStatus.REJECTED })
  })

  async function profile(viewer: UserActor, userId = owner.id) {
    return createUserService(db).getUserById(viewer, GetUserByIdSchema.parse({ userId }))
  }

  it.each([
    { viewer: 'another user', of: () => actor(stranger), reports: 1, votes: 1, games: 1 },
    {
      viewer: 'another user who shows adult games',
      of: () => actor(stranger, true),
      reports: 2,
      votes: 1,
      games: 1,
    },
    { viewer: 'the owner', of: () => actor(owner), reports: 2, votes: 1, games: 2 },
    { viewer: 'a moderator', of: () => actor(moderator), reports: 3, votes: 2, games: 3 },
  ])('counts for $viewer match the lists they summarise', async ({ of, reports, votes, games }) => {
    const result = await profile(of())

    const options =
      kind === 'handheld' ? result.filterOptions.emulators : result.filterOptions.pcEmulators
    expect(options).toEqual(result[countKey].items.map((report) => report.emulator.name).sort())
    expect(result._count[countKey]).toBe(reports)
    expect(result._count[countKey]).toBe(result[countKey].pagination.total)
    expect(result._count.votes).toBe(votes)
    expect(result._count.votes).toBe(result.votes.pagination.total)
    expect(result._count.submittedGames).toBe(games)
  })

  it('filters by emulator without narrowing the available choices', async () => {
    const initial = await profile(actor(moderator))
    const emulator = initial[countKey].items[0].emulator.name
    const field = kind === 'handheld' ? 'listingsEmulator' : 'pcListingsEmulator'
    const result = await createUserService(db).getUserById(
      actor(moderator),
      GetUserByIdSchema.parse({ userId: owner.id, [field]: emulator }),
    )
    expect(result[countKey].items.map((report) => report.emulator.name)).toEqual([emulator])
    expect(result.filterOptions).toEqual(initial.filterOptions)
  })

  it('leaves voided votes out of the received and cast totals', async () => {
    const author = await fixtures.createUser()
    const voter = await fixtures.createUser()
    const abuser = await fixtures.createUser()
    const game = await fixtures.createGame()
    const report = await createReport(kind, author.id, ApprovalStatus.APPROVED, game)
    await vote(kind, voter.id, report.id)
    await vote(kind, stranger.id, report.id, { value: false })
    await vote(kind, abuser.id, report.id, { value: false, nullifiedAt: new Date() })

    const received = await profile(actor(stranger), author.id)
    expect(received.voteSummary).toEqual({ total: 2, upvotes: 1, downvotes: 1 })

    const cast = await profile(actor(stranger), abuser.id)
    expect(cast._count.votes).toBe(0)
    expect(cast.votes).toMatchObject({ items: [], pagination: { total: 0 } })
    const castForModerator = await profile(actor(moderator), abuser.id)
    expect(castForModerator._count.votes).toBe(1)
    expect(castForModerator.votes.items).toHaveLength(1)
  })

  it('searches and pages the reports without changing the counts', async () => {
    const result = await createUserService(db).getUserById(
      actor(moderator),
      GetUserByIdSchema.parse({
        userId: owner.id,
        [`${countKey}Limit`]: 2,
        [`${countKey}Page`]: 2,
        [`${countKey}Search`]: fixtures.prefix,
        votesSearch: 'no such game',
      }),
    )

    expect(result[countKey].items).toHaveLength(1)
    expect(result[countKey].pagination).toMatchObject({ total: 3, page: 2 })
    expect(result.votes).toMatchObject({ items: [], pagination: { total: 0 } })
    expect(result._count.votes).toBe(2)
  })

  it('shows only public counts on a private profile', async () => {
    const privateOwner = await fixtures.createUser()
    const game = await fixtures.createGame({ submittedBy: privateOwner.id })
    await db.userSettings.create({ data: { userId: privateOwner.id, profilePublic: false } })
    await createReport(kind, privateOwner.id, ApprovalStatus.PENDING, game)
    const report = await createReport(kind, privateOwner.id, ApprovalStatus.APPROVED, game)
    await vote(kind, privateOwner.id, report.id)

    const result = await profile(actor(stranger), privateOwner.id)

    expect(result.limitedProfile).toBe(true)
    expect(result._count[countKey]).toBe(1)
    expect(result._count.submittedGames).toBe(1)
    expect(result._count.votes).toBe(0)
  })
})

function mobilePreferences(viewer: User) {
  return mobilePreferencesRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: viewer.id,
    session: { user: { ...viewer, permissions: [], showNsfw: false } },
  })
}

function mobileProfile(userId: string, viewer: User) {
  return mobilePreferences(viewer).profile({ userId })
}

describe('mobile profile counts', () => {
  it('count only the Handheld Reports, votes and comments the viewer may see', async () => {
    const owner = await fixtures.createUser()
    const stranger = await fixtures.createUser()
    const otherAuthor = await fixtures.createUser()
    const game = await fixtures.createGame()

    await createReport('handheld', owner.id, ApprovalStatus.APPROVED, game)
    await createReport('handheld', owner.id, ApprovalStatus.PENDING, game)
    await createReport('handheld', owner.id, ApprovalStatus.REJECTED, game)
    await createReport('pc', owner.id, ApprovalStatus.PENDING, game)
    const approved = await createReport('handheld', otherAuthor.id, ApprovalStatus.APPROVED, game)
    const rejected = await createReport('handheld', otherAuthor.id, ApprovalStatus.REJECTED, game)
    await vote('handheld', owner.id, approved.id)
    await vote('handheld', owner.id, rejected.id)
    const voidedOn = await createReport('handheld', otherAuthor.id, ApprovalStatus.APPROVED, game)
    await vote('handheld', owner.id, voidedOn.id, { nullifiedAt: new Date() })
    await fixtures.createComment(approved.id, owner.id)
    await fixtures.createComment(rejected.id, owner.id)
    const deleted = await fixtures.createComment(approved.id, owner.id)
    await db.comment.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } })

    await expect(mobileProfile(owner.id, stranger)).resolves.toMatchObject({
      _count: { listings: 1, votes: 1, comments: 1 },
    })
    await expect(mobileProfile(owner.id, owner)).resolves.toMatchObject({
      _count: { listings: 2, votes: 1, comments: 1 },
    })

    await db.userSettings.upsert({
      where: { userId: owner.id },
      create: { userId: owner.id, showVotingActivity: false },
      update: { showVotingActivity: false },
    })
    await expect(mobileProfile(owner.id, stranger)).resolves.toMatchObject({
      _count: { votes: 0 },
    })
    await expect(mobileProfile(owner.id, owner)).resolves.toMatchObject({
      _count: { votes: 1 },
    })
  })
})

describe('mobile own profile', () => {
  it('totals approved reports of both kinds and their votes without voided ones', async () => {
    const owner = await fixtures.createUser({ name: 'Author' })
    const voter = await fixtures.createUser()
    const secondVoter = await fixtures.createUser()
    const game = await fixtures.createGame({ submittedBy: owner.id })
    const handheld = await createReport('handheld', owner.id, ApprovalStatus.APPROVED, game)
    const pc = await createReport('pc', owner.id, ApprovalStatus.APPROVED, game)
    const rejected = await createReport('handheld', owner.id, ApprovalStatus.REJECTED, game)
    await createReport('pc', owner.id, ApprovalStatus.PENDING, game)
    await vote('handheld', voter.id, handheld.id)
    await vote('handheld', voter.id, rejected.id)
    await vote('pc', voter.id, pc.id)
    await vote('handheld', secondVoter.id, handheld.id, { nullifiedAt: new Date() })
    await vote('pc', secondVoter.id, pc.id, { nullifiedAt: new Date() })
    await db.$transaction(async (tx) => {
      await recountReportVotes(tx, 'handheld', [handheld.id, rejected.id])
      await recountReportVotes(tx, 'pc', [pc.id])
    })
    await fixtures.createComment(handheld.id, owner.id)

    await expect(mobilePreferences(owner).currentProfile()).resolves.toEqual({
      id: owner.id,
      name: 'Author',
      email: owner.email,
      trustScore: owner.trustScore,
      profileImage: owner.profileImage,
      role: owner.role,
      bio: owner.bio,
      createdAt: owner.createdAt,
      reportCount: 2,
      receivedVoteCount: 2,
      votesReceived: 3,
      _count: { listings: 2, pcListings: 2, votes: 0, comments: 1, submittedGames: 1 },
    })
    await expect(mobilePreferences(voter).currentProfile()).resolves.toMatchObject({
      reportCount: 0,
      receivedVoteCount: 0,
      votesReceived: 0,
      _count: { votes: 2 },
    })
    await expect(mobilePreferences(secondVoter).currentProfile()).resolves.toMatchObject({
      _count: { votes: 0 },
    })
  })

  it('returns null when the account is gone', async () => {
    const user = await fixtures.createUser()
    const deleted = { ...user, id: crypto.randomUUID() }
    await expect(mobilePreferences(deleted).currentProfile()).resolves.toBeNull()
  })
})
