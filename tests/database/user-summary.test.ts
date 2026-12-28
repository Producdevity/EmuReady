import { afterAll, describe, expect, it } from 'vitest'
import { createUserSummaryService } from '@/features/users/server/user-summary.service'
import { getTrustLevel } from '@/lib/trust/config'
import { Role } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('user-summary')
const { db } = fixtures
const service = createUserSummaryService(db)

afterAll(fixtures.cleanup)

describe('trust', () => {
  it('returns the trust score and its level', async () => {
    const user = await fixtures.createUser()
    await db.user.update({ where: { id: user.id }, data: { trustScore: 75 } })

    await expect(service.trust(user.id)).resolves.toEqual({
      trustScore: 75,
      trustLevel: getTrustLevel(75),
    })
  })

  it('adds the user name for the public view', async () => {
    const user = await fixtures.createUser({ name: 'Trusted Person' })
    await db.user.update({ where: { id: user.id }, data: { trustScore: 30 } })

    await expect(service.trustWithName(user.id)).resolves.toEqual({
      trustScore: 30,
      trustLevel: getTrustLevel(30),
      userName: 'Trusted Person',
    })
  })

  it('reports an unknown user as not found', async () => {
    await expect(service.trust(crypto.randomUUID())).rejects.toMatchObject({ kind: 'NOT_FOUND' })
    await expect(service.trustWithName(crypto.randomUUID())).rejects.toMatchObject({
      kind: 'NOT_FOUND',
    })
  })
})

describe('profile', () => {
  function withNsfw<User>(user: User, showNsfw: boolean) {
    return { ...user, showNsfw }
  }

  async function viewerAndOwner(settings?: { profilePublic: boolean }) {
    const viewer = await fixtures.createUser()
    const owner = await fixtures.createUser({ settings })
    await db.user.update({ where: { id: owner.id }, data: { bio: 'About the owner' } })
    return { viewer: withNsfw(viewer, false), owner: withNsfw(owner, false) }
  }

  it('returns the bio and report, vote and comment counts of an accessible profile', async () => {
    const { viewer, owner } = await viewerAndOwner()
    const game = await fixtures.createGame()
    const device = await fixtures.createDevice()
    const catalog = await fixtures.createReportCatalog()
    const listing = await fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      { authorId: owner.id },
    )
    await fixtures.createComment(listing.id, owner.id)
    await db.vote.create({ data: { listingId: listing.id, userId: owner.id, value: true } })

    await expect(service.profile(owner.id, viewer)).resolves.toEqual({
      id: owner.id,
      name: owner.name,
      bio: 'About the owner',
      createdAt: owner.createdAt,
      _count: { listings: 1, votes: 1, comments: 1 },
      blockedByViewer: false,
    })
  })

  it('counts reports on adult games only for a viewer who shows them', async () => {
    const { viewer, owner } = await viewerAndOwner()
    const adultGame = await fixtures.createGame({ isErotic: true })
    const device = await fixtures.createDevice()
    await fixtures.createListing(
      await fixtures.createReportCatalog(),
      { gameId: adultGame.id, deviceId: device.id },
      { authorId: owner.id },
    )

    await expect(service.profile(owner.id, viewer)).resolves.toMatchObject({
      _count: { listings: 0 },
    })
    await expect(service.profile(owner.id, withNsfw(viewer, true))).resolves.toMatchObject({
      _count: { listings: 1 },
    })
  })

  it('returns nothing for an unknown user', async () => {
    const { viewer } = await viewerAndOwner()

    await expect(service.profile(crypto.randomUUID(), viewer)).resolves.toBeNull()
  })

  it('hides bio and counts of a private profile from other users but not from its owner', async () => {
    const { viewer, owner } = await viewerAndOwner({ profilePublic: false })

    await expect(service.profile(owner.id, viewer)).resolves.toEqual({
      id: owner.id,
      name: owner.name,
      createdAt: owner.createdAt,
      bio: null,
      _count: { listings: 0, votes: 0, comments: 0 },
      blockedByViewer: false,
    })
    await expect(service.profile(owner.id, owner)).resolves.toMatchObject({
      bio: 'About the owner',
    })
  })

  it('shows a profile the viewer blocked as limited and flagged', async () => {
    const { viewer, owner } = await viewerAndOwner()
    await db.userBlock.create({ data: { blockerId: viewer.id, blockedId: owner.id } })

    await expect(service.profile(owner.id, viewer)).resolves.toEqual({
      id: owner.id,
      name: owner.name,
      createdAt: owner.createdAt,
      bio: null,
      _count: { listings: 0, votes: 0, comments: 0 },
      blockedByViewer: true,
    })
  })

  it('refuses the profile of a user who blocked the viewer', async () => {
    const { viewer, owner } = await viewerAndOwner()
    await db.userBlock.create({ data: { blockerId: owner.id, blockedId: viewer.id } })

    await expect(service.profile(owner.id, viewer)).rejects.toMatchObject({
      kind: 'FORBIDDEN',
      message: 'This user profile is not accessible.',
    })
  })

  it('refuses the profile of a banned user to a viewer who cannot moderate', async () => {
    const { viewer, owner } = await viewerAndOwner()
    const moderator = await fixtures.createUser({ role: Role.MODERATOR })
    await db.userBan.create({
      data: { userId: owner.id, bannedById: moderator.id, reason: 'test', isActive: true },
    })

    await expect(service.profile(owner.id, viewer)).rejects.toMatchObject({ kind: 'FORBIDDEN' })
    await expect(service.profile(owner.id, withNsfw(moderator, false))).resolves.toMatchObject({
      id: owner.id,
    })
  })
})
