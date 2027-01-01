import { beforeEach, expect, it, vi } from 'vitest'
import { prisma } from '@/server/db'
import { Role } from '@orm/client'
import { checkProfileAccess, PROFILE_ACCESS_REASONS } from './profile-access.service'

const database = vi.hoisted(() => ({
  user: { findUnique: vi.fn() },
  userBlock: { findMany: vi.fn() },
}))
vi.mock('@/server/db', () => ({ prisma: database }))

const viewer = { currentUserId: 'viewer', currentUserRole: Role.USER }
const moderator = { currentUserId: 'moderator', currentUserRole: Role.MODERATOR }
const owner = { currentUserId: 'owner', currentUserRole: Role.USER }
const viewerBlocksOwner = { blockerId: 'viewer', blockedId: 'owner' }
const ownerBlocksViewer = { blockerId: 'owner', blockedId: 'viewer' }

function givenProfile(profile: { userBans?: object[]; settings?: object | null } = {}) {
  database.user.findUnique.mockResolvedValue({
    id: 'owner',
    userBans: [],
    settings: null,
    ...profile,
  })
}

beforeEach(() => {
  vi.resetAllMocks()
  database.userBlock.findMany.mockResolvedValue([])
})

it('reports a missing user as not found', async () => {
  database.user.findUnique.mockResolvedValue(null)

  await expect(checkProfileAccess(prisma, 'owner', {})).resolves.toEqual({
    accessible: false,
    reason: PROFILE_ACCESS_REASONS.NOT_FOUND,
  })
})

it('shows a banned profile to moderators only', async () => {
  givenProfile({ userBans: [{ id: 'ban-1' }] })

  await expect(checkProfileAccess(prisma, 'owner', viewer)).resolves.toEqual({
    accessible: false,
    reason: PROFILE_ACCESS_REASONS.BANNED,
  })
  await expect(checkProfileAccess(prisma, 'owner', moderator)).resolves.toMatchObject({
    accessible: true,
    isBanned: true,
    isMod: true,
    canViewBannedUsers: true,
  })
})

it.each([
  ['the viewer blocked the owner', [viewerBlocksOwner], PROFILE_ACCESS_REASONS.BLOCKED_BY_VIEWER],
  [
    'both blocked each other',
    [viewerBlocksOwner, ownerBlocksViewer],
    PROFILE_ACCESS_REASONS.BLOCKED_BY_OWNER,
  ],
])('names the block before the privacy setting when %s', async (_case, blocks, reason) => {
  givenProfile({ settings: { profilePublic: false } })
  database.userBlock.findMany.mockResolvedValue(blocks)

  await expect(checkProfileAccess(prisma, 'owner', viewer)).resolves.toEqual({
    accessible: false,
    reason,
  })
})

it('looks up no blocks for a visitor without an account', async () => {
  givenProfile()

  await expect(checkProfileAccess(prisma, 'owner', {})).resolves.toMatchObject({
    accessible: true,
    hiddenUserIds: [],
  })
  expect(database.userBlock.findMany).not.toHaveBeenCalled()
})

it('shows a private profile to its owner and moderators only', async () => {
  givenProfile({ settings: { profilePublic: false } })
  const refused = { accessible: false, reason: PROFILE_ACCESS_REASONS.PRIVATE }

  await expect(checkProfileAccess(prisma, 'owner', {})).resolves.toEqual(refused)
  await expect(checkProfileAccess(prisma, 'owner', viewer)).resolves.toEqual(refused)
  await expect(checkProfileAccess(prisma, 'owner', owner)).resolves.toMatchObject({
    accessible: true,
    isOwner: true,
    isMod: false,
  })
  await expect(checkProfileAccess(prisma, 'owner', moderator)).resolves.toMatchObject({
    accessible: true,
    isOwner: false,
    isMod: true,
  })
})

it('passes on the privacy settings of the owner', async () => {
  const settings = {
    profilePublic: true,
    showVotingActivity: false,
    allowFollows: false,
    allowFriendRequests: true,
    followersVisible: false,
    followingVisible: true,
  }
  givenProfile({ settings })

  await expect(checkProfileAccess(prisma, 'owner', {})).resolves.toMatchObject({
    privacySettings: settings,
  })
})

it('treats a profile without settings as public', async () => {
  givenProfile()

  await expect(checkProfileAccess(prisma, 'owner', {})).resolves.toMatchObject({
    isBanned: false,
    canViewBannedUsers: false,
    privacySettings: {
      profilePublic: true,
      showVotingActivity: true,
      allowFollows: true,
      allowFriendRequests: true,
      followersVisible: true,
      followingVisible: true,
    },
  })
})

it('hides adult games unless the viewer asked for them', async () => {
  givenProfile()

  await expect(checkProfileAccess(prisma, 'owner', {})).resolves.toMatchObject({ showNsfw: false })
  await expect(checkProfileAccess(prisma, 'owner', { showNsfw: true })).resolves.toMatchObject({
    showNsfw: true,
  })
})
