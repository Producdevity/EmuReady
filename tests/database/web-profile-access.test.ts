import { afterAll, describe, expect, it, vi } from 'vitest'
import { createUsersRouter } from '@/features/users/server/user.router'
import { createUserService } from '@/server/api/users-composition'
import { ApprovalStatus, Role, TrustAction, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('web-profile-access')
const { db } = fixtures
const usersRouter = createUsersRouter(createUserService)

afterAll(fixtures.cleanup)

const HOUR = 3_600_000

function hoursFromNow(hours: number) {
  return new Date(Date.now() + hours * HOUR)
}

function callerFor(viewer: User | null) {
  return usersRouter.createCaller({
    prisma: db,
    headers: new Headers(),
    session: viewer
      ? {
          user: {
            id: viewer.id,
            name: viewer.name,
            email: viewer.email,
            role: viewer.role,
            permissions: [],
            showNsfw: false,
          },
        }
      : null,
  })
}

function block(blocker: User, blocked: User) {
  return db.userBlock.create({ data: { blockerId: blocker.id, blockedId: blocked.id } })
}

async function createReports(author: User, status: ApprovalStatus = ApprovalStatus.APPROVED) {
  const catalog = await fixtures.createReportCatalog()
  const gameId = (await fixtures.createGame()).id
  const options = { authorId: author.id, status }
  const handheld = await fixtures.createListing(
    catalog,
    { gameId, deviceId: (await fixtures.createDevice()).id },
    options,
  )
  const pc = await fixtures.createPcListing(
    catalog,
    { gameId, cpuId: (await fixtures.createCpu()).id },
    options,
  )
  return { handheldId: handheld.id, pcId: pc.id }
}

async function voteOnHandheld(user: User, listingId: string, fields: { createdAt?: Date } = {}) {
  await db.vote.create({ data: { userId: user.id, listingId, value: true, ...fields } })
}

async function voteOnPc(user: User, pcListingId: string, fields: { createdAt?: Date } = {}) {
  await db.pcListingVote.create({ data: { userId: user.id, pcListingId, value: false, ...fields } })
}

type OwnerOptions = Parameters<typeof fixtures.createUser>[0]

/** An owner with a report of each kind, which others voted on, and votes on someone's reports. */
async function createOwner(options: OwnerOptions = {}) {
  const owner = await fixtures.createUser(options)
  const otherAuthor = await fixtures.createUser()
  const voter = await fixtures.createUser()
  const own = await createReports(owner)
  const others = await createReports(otherAuthor)
  await voteOnHandheld(voter, own.handheldId)
  await voteOnHandheld(otherAuthor, own.handheldId)
  await voteOnPc(voter, own.pcId)
  await voteOnHandheld(owner, others.handheldId)
  await voteOnPc(owner, others.pcId)
  await db.trustActionLog.create({
    data: { userId: owner.id, action: TrustAction.UPVOTE, weight: 1 },
  })
  return { owner, otherAuthor, own, others }
}

describe('a web profile', () => {
  it('shows the reports and votes of both kinds, and no email address', async () => {
    const { owner, own } = await createOwner()

    const profile = await callerFor(null).getUserById({ userId: owner.id })

    expect(profile.listings.items.map((report) => report.id)).toEqual([own.handheldId])
    expect(profile.pcListings.items.map((report) => report.id)).toEqual([own.pcId])
    expect(profile.votes.items.map((vote) => vote.report.reportType).sort()).toEqual([
      'handheld',
      'pc',
    ])
    expect(profile.trustActionLogs.items).toHaveLength(1)
    expect(profile).not.toHaveProperty('email')
  })

  it('sums up the Handheld Reports and filters them by system and rating', async () => {
    const { owner, own } = await createOwner()
    const handheld = await db.listing.findUniqueOrThrow({
      where: { id: own.handheldId },
      select: {
        game: { select: { systemId: true } },
        performance: { select: { rank: true } },
        device: { select: { modelName: true, brand: { select: { name: true } } } },
      },
    })
    const systemId = handheld.game.systemId
    const { rank } = handheld.performance
    const { brand, modelName } = handheld.device
    const read = async (filters: { listingsSystem?: string; listingsRating?: number }) =>
      callerFor(null).getUserById({ userId: owner.id, ...filters })

    const profile = await read({})
    expect(profile.ratings.filter((rating) => rating.count > 0)).toMatchObject([{ rank, count: 1 }])
    expect(profile.filterOptions.devices).toMatchObject([
      { label: `${brand.name} ${modelName}`, count: 1 },
    ])
    expect(profile.filterOptions.systems.map((system) => system.id)).toEqual([systemId])

    const matching = await read({ listingsSystem: systemId, listingsRating: rank })
    expect(matching.listings.items.map((report) => report.id)).toEqual([own.handheldId])
    expect((await read({ listingsRating: rank + 100 })).listings.items).toEqual([])
    expect((await read({ listingsSystem: owner.id })).listings.items).toEqual([])
  })

  it('offers a system and emulator as filter only when the viewer sees a report for them', async () => {
    const owner = await fixtures.createUser()
    await createReports(owner, ApprovalStatus.REJECTED)
    const pending = await createReports(owner, ApprovalStatus.PENDING)
    const approved = await createReports(owner)
    const choicesOf = async (ids: string[]) => {
      const reports = await db.listing.findMany({
        where: { id: { in: ids } },
        select: { emulator: { select: { name: true } }, game: { select: { systemId: true } } },
      })
      return {
        emulators: reports.map((report) => report.emulator.name).sort(),
        systems: [...new Set(reports.map((report) => report.game.systemId))].sort(),
      }
    }
    const read = async (viewer: User | null) => {
      const { filterOptions } = await callerFor(viewer).getUserById({ userId: owner.id })
      return {
        emulators: [...filterOptions.emulators].sort(),
        systems: filterOptions.systems.map((system) => system.id).sort(),
      }
    }

    const visible = await choicesOf([approved.handheldId])
    expect(await read(null)).toEqual(visible)
    expect(await read(await fixtures.createUser())).toEqual(visible)
    expect((await read(await fixtures.createUser({ role: Role.MODERATOR }))).emulators).toEqual(
      expect.arrayContaining((await choicesOf([pending.handheldId])).emulators),
    )
  })

  it('pages the votes on both report kinds as one list, newest first', async () => {
    const owner = await fixtures.createUser()
    const author = await fixtures.createUser()
    const recent = await createReports(author)
    const old = await createReports(author)
    await voteOnHandheld(owner, recent.handheldId, { createdAt: hoursFromNow(-1) })
    await voteOnPc(owner, recent.pcId, { createdAt: hoursFromNow(-2) })
    await voteOnPc(owner, old.pcId, { createdAt: hoursFromNow(-3) })
    await voteOnHandheld(owner, old.handheldId, { createdAt: hoursFromNow(-4) })

    const page = async (votesPage: number) => {
      const profile = await callerFor(null).getUserById({
        userId: owner.id,
        votesPage,
        votesLimit: 2,
      })
      expect(profile.votes.pagination).toMatchObject({ total: 4, page: votesPage, pages: 2 })
      return profile.votes.items.map((vote) => vote.report.id)
    }

    expect(await page(1)).toEqual([recent.handheldId, recent.pcId])
    expect(await page(2)).toEqual([old.pcId, old.handheldId])
  })

  it('hides the reports and votes of a private profile', async () => {
    const { owner } = await createOwner({ settings: { profilePublic: false } })

    const profile = await callerFor(await fixtures.createUser()).getUserById({ userId: owner.id })

    expect(profile.limitedProfile).toBe(true)
    expect(profile.listings.items).toEqual([])
    expect(profile.pcListings.items).toEqual([])
    expect(profile.votes.items).toEqual([])
    expect(profile.trustActionLogs.items).toEqual([])
    expect(profile.ratings).toEqual([])
    expect(profile.filterOptions.devices).toEqual([])
  })

  it('hides cast votes when the owner turned them off, but not the votes on their reports', async () => {
    const { owner } = await createOwner({ settings: { showVotingActivity: false } })
    const received = { total: 3, upvotes: 2, downvotes: 1 }
    const viewer = await fixtures.createUser()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })

    for (const reader of [null, viewer]) {
      const profile = await callerFor(reader).getUserById({ userId: owner.id })
      expect(profile.votes.items).toEqual([])
      expect(profile._count.votes).toBe(0)
      expect(profile.voteSummary).toEqual(received)
    }
    for (const reader of [owner, moderator]) {
      const profile = await callerFor(reader).getUserById({ userId: owner.id })
      expect(profile.votes.items).toHaveLength(2)
      expect(profile._count.votes).toBe(2)
      expect(profile.voteSummary).toEqual(received)
    }
  })

  it('leaves void votes and deleted reports out of the votes on their reports', async () => {
    const { owner, own } = await createOwner()
    const deleted = await createReports(owner)
    const voter = await fixtures.createUser()
    await voteOnHandheld(voter, deleted.handheldId)
    await voteOnPc(voter, deleted.pcId)
    await db.listing.update({
      where: { id: deleted.handheldId },
      data: { deletedAt: new Date() },
    })
    await db.pcListing.update({ where: { id: deleted.pcId }, data: { deletedAt: new Date() } })
    await db.pcListingVote.updateMany({
      where: { pcListingId: own.pcId },
      data: { nullifiedAt: new Date() },
    })

    const profile = await callerFor(null).getUserById({ userId: owner.id })

    expect(profile.voteSummary).toEqual({ total: 2, upvotes: 2, downvotes: 0 })
  })
})

describe('blocks and bans on a web profile', () => {
  it('limits the profile of a user the viewer blocked, also for a moderator', async () => {
    const { owner } = await createOwner()
    for (const role of [Role.USER, Role.MODERATOR]) {
      const viewer = await fixtures.createUser({ role })
      await block(viewer, owner)

      const profile = await callerFor(viewer).getUserById({ userId: owner.id })

      expect(profile).toMatchObject({ limitedProfile: true, blockedByViewer: true })
      expect(profile.listings.items).toEqual([])
      expect(profile.votes.items).toEqual([])
    }
  })

  it('refuses the profile of a user who blocked the viewer', async () => {
    const { owner } = await createOwner()
    const viewer = await fixtures.createUser()
    await block(owner, viewer)

    await expect(callerFor(viewer).getUserById({ userId: owner.id })).rejects.toThrow(
      'This user profile is not accessible.',
    )
  })

  it('leaves out votes on reports by authors who blocked the viewer', async () => {
    const { owner, otherAuthor } = await createOwner()
    const viewer = await fixtures.createUser()
    await block(otherAuthor, viewer)

    expect((await callerFor(null).getUserById({ userId: owner.id })).votes.items).toHaveLength(2)
    expect((await callerFor(viewer).getUserById({ userId: owner.id })).votes.items).toEqual([])
  })

  it.each([
    { ban: 'without an end date', fields: {}, banned: true },
    { ban: 'that ends later', fields: { expiresAt: hoursFromNow(24) }, banned: true },
    { ban: 'that has ended', fields: { expiresAt: hoursFromNow(-1) }, banned: false },
    { ban: 'that was lifted', fields: { isActive: false }, banned: false },
  ])('a ban $ban hides the profile from others: $banned', async ({ fields, banned }) => {
    const { owner } = await createOwner()
    await db.userBan.create({ data: { userId: owner.id, reason: 'Spam', ...fields } })
    const viewer = await fixtures.createUser()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    const asViewer = callerFor(viewer).getUserById({ userId: owner.id })

    if (banned) await expect(asViewer).rejects.toMatchObject({ code: 'FORBIDDEN' })
    else expect((await asViewer).listings.items).toHaveLength(1)
    const asModerator = await callerFor(moderator).getUserById({ userId: owner.id })
    expect(asModerator.isBanned).toBe(banned)
  })

  it('shows the profile again once the ban ends, without anyone lifting it', async () => {
    const { owner } = await createOwner()
    await db.userBan.create({
      data: { userId: owner.id, reason: 'Spam', expiresAt: hoursFromNow(1) },
    })
    const viewer = callerFor(await fixtures.createUser())
    const moderator = callerFor(await fixtures.createUser({ role: Role.MODERATOR }))

    await expect(viewer.getUserById({ userId: owner.id })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })
    expect((await moderator.getUserById({ userId: owner.id })).isBanned).toBe(true)

    vi.useFakeTimers({ toFake: ['Date'], now: hoursFromNow(2) })
    try {
      expect((await viewer.getUserById({ userId: owner.id })).listings.items).toHaveLength(1)
      expect((await moderator.getUserById({ userId: owner.id })).isBanned).toBe(false)
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('the own web profile', () => {
  it('counts the approved reports of both kinds as contributions', async () => {
    const { owner } = await createOwner()
    await createReports(owner)
    await createReports(owner, ApprovalStatus.REJECTED)

    const profile = await callerFor(owner).getProfile()

    expect(profile).toMatchObject({ id: owner.id, email: owner.email, contributionCount: 4 })
  })
})
