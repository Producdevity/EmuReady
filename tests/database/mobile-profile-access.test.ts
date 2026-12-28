import { afterAll, describe, expect, it, vi } from 'vitest'
import { mobileListingsRouter } from '@/server/api/routers/mobile/listings'
import { mobilePcListingsRouter } from '@/server/api/routers/mobile/pcListings'
import { mobilePreferencesRouter } from '@/server/api/routers/mobile/preferences'
import { mobileSocialRouter } from '@/server/api/routers/mobile/social'
import { mobileUsersRouter } from '@/server/api/routers/mobile/users'
import { ApprovalStatus, Role, type User } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

const fixtures = createRepositoryFixtures('mobile-profile-access')
const { db } = fixtures

afterAll(fixtures.cleanup)

function contextFor(viewer: User | null) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: viewer?.id ?? null,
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
  }
}

function reportsProfile(viewer: User | null, owner: User) {
  return mobileUsersRouter.createCaller(contextFor(viewer)).byId({ userId: owner.id })
}

function summaryProfile(viewer: User | null, owner: User) {
  return mobilePreferencesRouter.createCaller(contextFor(viewer)).profile({ userId: owner.id })
}

function block(blocker: User, blocked: User) {
  return db.userBlock.create({ data: { blockerId: blocker.id, blockedId: blocked.id } })
}

function ban(user: User) {
  return db.userBan.create({ data: { userId: user.id, reason: 'Spam' } })
}

type OwnerOptions = Parameters<typeof fixtures.createUser>[0]

async function createOwner(options: OwnerOptions = {}) {
  const owner = await fixtures.createUser(options)
  await db.user.update({ where: { id: owner.id }, data: { bio: 'Handheld tester' } })
  const catalog = await fixtures.createReportCatalog()
  const gameId = (await fixtures.createGame()).id
  const deviceId = (await fixtures.createDevice()).id
  const cpuId = (await fixtures.createCpu()).id

  async function createReports(status: ApprovalStatus) {
    const report = { authorId: owner.id, status }
    const handheld = await fixtures.createListing(catalog, { gameId, deviceId }, report)
    const pc = await fixtures.createPcListing(catalog, { gameId, cpuId }, report)
    return { handheld: handheld.id, pc: pc.id }
  }

  return {
    owner,
    approved: await createReports(ApprovalStatus.APPROVED),
    pending: await createReports(ApprovalStatus.PENDING),
    rejected: await createReports(ApprovalStatus.REJECTED),
  }
}

function shownIds(profile: Awaited<ReturnType<typeof reportsProfile>>) {
  return {
    handheld: profile.listings.items.map((report) => report.id).sort(),
    pc: profile.pcListings.items.map((report) => report.id).sort(),
  }
}

const NOTHING = { handheld: [], pc: [] }

describe('a profile with its reports in the app', () => {
  it('shows others the approved reports of both kinds, and no email address', async () => {
    const { owner, approved } = await createOwner()
    const viewer = await fixtures.createUser()

    for (const reader of [viewer, null]) {
      const profile = await reportsProfile(reader, owner)
      expect(profile).toMatchObject({
        id: owner.id,
        bio: 'Handheld tester',
        limitedProfile: false,
        blockedByViewer: false,
      })
      expect(profile).not.toHaveProperty('email')
      expect(shownIds(profile)).toEqual({ handheld: [approved.handheld], pc: [approved.pc] })
    }
  })

  it('carries the trust level and the votes on each report', async () => {
    const { owner, approved } = await createOwner()
    await db.user.update({ where: { id: owner.id }, data: { trustScore: 250 } })
    await db.listing.update({ where: { id: approved.handheld }, data: { voteCount: 3 } })
    await db.pcListing.update({ where: { id: approved.pc }, data: { voteCount: 2 } })

    const profile = await reportsProfile(null, owner)

    expect(profile.trustLevel).toBe('Trusted')
    expect(profile.listings.items).toMatchObject([{ voteCount: 3, _count: { votes: 3 } }])
    expect(profile.pcListings.items).toMatchObject([{ voteCount: 2, _count: { votes: 2 } }])
  })

  it('shows owners their pending reports too, also when their profile is private', async () => {
    const { owner, approved, pending } = await createOwner({ settings: { profilePublic: false } })

    const profile = await reportsProfile(owner, owner)

    expect(profile.limitedProfile).toBe(false)
    expect(shownIds(profile)).toEqual({
      handheld: [approved.handheld, pending.handheld].sort(),
      pc: [approved.pc, pending.pc].sort(),
    })
  })

  it('pages each report kind on its own', async () => {
    const { owner } = await createOwner()
    const catalog = await fixtures.createReportCatalog()
    const deviceId = (await fixtures.createDevice()).id
    for (let index = 0; index < 2; index += 1) {
      const gameId = (await fixtures.createGame()).id
      await fixtures.createListing(catalog, { gameId, deviceId }, { authorId: owner.id })
    }
    const page = (listingsPage: number) =>
      mobileUsersRouter
        .createCaller(contextFor(null))
        .byId({ userId: owner.id, listingsPage, listingsLimit: 2, pcListingsLimit: 2 })

    const first = await page(1)
    const second = await page(2)

    expect(first.listings.pagination).toMatchObject({ page: 1, total: 3, hasNextPage: true })
    expect(second.listings.pagination).toMatchObject({ page: 2, total: 3, hasNextPage: false })
    const handheldIds = [...shownIds(first).handheld, ...shownIds(second).handheld]
    expect(new Set(handheldIds).size).toBe(3)
    expect(second.pcListings.pagination).toMatchObject({ page: 1, total: 1, hasNextPage: false })
  })

  it('hides the bio and the reports of a private profile', async () => {
    const { owner } = await createOwner({ settings: { profilePublic: false } })
    const viewer = await fixtures.createUser()

    for (const reader of [viewer, null]) {
      const profile = await reportsProfile(reader, owner)
      expect(profile).toMatchObject({ limitedProfile: true, blockedByViewer: false, bio: null })
      expect(shownIds(profile)).toEqual(NOTHING)
    }
  })

  it('shows banned profiles to moderators only', async () => {
    const { owner, approved } = await createOwner()
    await ban(owner)
    const viewer = await fixtures.createUser()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })

    await expect(reportsProfile(viewer, owner)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(reportsProfile(null, owner)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    expect(shownIds(await reportsProfile(moderator, owner)).handheld).toContain(approved.handheld)
  })

  it('reports a missing user as not found', async () => {
    const missing = { ...(await fixtures.createUser()), id: crypto.randomUUID() }

    await expect(reportsProfile(null, missing)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  })
})

describe('a profile summary in the app', () => {
  it('shows the bio of a public profile and hides it for a private one', async () => {
    const { owner } = await createOwner()
    const { owner: privateOwner } = await createOwner({ settings: { profilePublic: false } })
    const viewer = await fixtures.createUser()

    expect(await summaryProfile(viewer, owner)).toMatchObject({
      id: owner.id,
      bio: 'Handheld tester',
      blockedByViewer: false,
    })
    expect(await summaryProfile(viewer, privateOwner)).toMatchObject({
      id: privateOwner.id,
      bio: null,
      blockedByViewer: false,
    })
  })

  it('asks for a sign-in', async () => {
    const owner = await fixtures.createUser()

    await expect(summaryProfile(null, owner)).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
  })
})

describe('blocks in the app', () => {
  it('limits the profile of a user the viewer blocked, and says so', async () => {
    const { owner } = await createOwner()
    const viewer = await fixtures.createUser()
    await block(viewer, owner)

    const profile = await reportsProfile(viewer, owner)

    expect(profile).toMatchObject({ limitedProfile: true, blockedByViewer: true, bio: null })
    expect(shownIds(profile)).toEqual(NOTHING)
    expect(await summaryProfile(viewer, owner)).toMatchObject({
      bio: null,
      _count: { listings: 0, votes: 0, comments: 0 },
      blockedByViewer: true,
    })
  })

  it('refuses the profile of a user who blocked the viewer', async () => {
    const { owner } = await createOwner()
    const viewer = await fixtures.createUser()
    await block(owner, viewer)

    await expect(reportsProfile(viewer, owner)).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(summaryProfile(viewer, owner)).rejects.toMatchObject({ code: 'FORBIDDEN' })
  })

  it('keeps the reports of a blocked user from opening, with a different reason each way', async () => {
    const { owner, approved } = await createOwner()
    const viewer = await fixtures.createUser()
    const blockedViewer = await fixtures.createUser()
    await block(viewer, owner)
    await block(owner, blockedViewer)

    const readers = (reader: User | null) => {
      const handheld = mobileListingsRouter.createCaller(contextFor(reader))
      const pc = mobilePcListingsRouter.createCaller(contextFor(reader))
      return [
        () => handheld.byId({ id: approved.handheld }),
        () => handheld.getEmulatorConfig({ listingId: approved.handheld }),
        () => pc.byId({ id: approved.pc }),
      ]
    }

    for (const open of readers(viewer)) {
      await expect(open()).rejects.toThrow('You blocked the author of this Compatibility Report')
    }
    for (const open of readers(blockedViewer)) {
      await expect(open()).rejects.toThrow('This Compatibility Report is not available')
    }
    const [openHandheld, , openPc] = readers(null)
    expect(await openHandheld?.()).toMatchObject({ id: approved.handheld })
    expect(await openPc?.()).toMatchObject({ id: approved.pc })
  })

  it('leaves blocked users out of the community feed in both directions, but not from a moderator they blocked', async () => {
    const viewer = await fixtures.createUser()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    const shown = await createOwner()
    const blockedByViewer = await createOwner()
    const blockedViewer = await createOwner()
    await block(viewer, blockedByViewer.owner)
    await block(blockedViewer.owner, viewer)
    await block(blockedViewer.owner, moderator)

    const authorsShownTo = async (reader: User) => {
      const feed = await mobileSocialRouter
        .createCaller(contextFor(reader))
        .getActivityFeed({ scope: 'community', page: 1, limit: 50 })
      return feed.items.map((item) => item.data.author?.id)
    }
    const authorIds = await authorsShownTo(viewer)

    expect(authorIds).toContain(shown.owner.id)
    expect(authorIds).not.toContain(blockedByViewer.owner.id)
    expect(authorIds).not.toContain(blockedViewer.owner.id)
    expect(await authorsShownTo(moderator)).toContain(blockedViewer.owner.id)
  })
})

describe('a banned user in the app', () => {
  it('can neither follow nor send a friend request', async () => {
    const banned = await fixtures.createUser()
    const other = await fixtures.createUser()
    await ban(banned)
    const caller = mobileSocialRouter.createCaller(contextFor(banned))

    await expect(caller.follow({ userId: other.id })).rejects.toMatchObject({ code: 'FORBIDDEN' })
    await expect(caller.sendFriendRequest({ userId: other.id })).rejects.toMatchObject({
      code: 'FORBIDDEN',
    })

    expect(await db.userFollow.count({ where: { followerId: banned.id } })).toBe(0)
    expect(await db.userRelationship.count({ where: { senderId: banned.id } })).toBe(0)
  })
})
