import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  PRIVATE_PROFILE_SETTINGS,
  PROFILE_ACCESS_REASONS,
  type ProfileAccessResult,
} from '@/features/users/server/profile-access.service'
import { prisma } from '@/server/db'
import { Role } from '@orm/client'
import { mobilePreferencesRouter } from './preferences'
import type * as ProfileAccess from '@/features/users/server/profile-access.service'

vi.mock('@/schemas/apiAccess', () => ({
  GetApiKeyUsageSchema: {},
  CreateApiKeySchema: {},
  UpdateApiKeySchema: {},
  RevokeApiKeySchema: {},
  ListApiKeysSchema: {},
}))

vi.mock('@/server/repositories/api-keys.repository', () => ({
  ApiKeysRepository: vi.fn().mockImplementation(function MockApiKeysRepository() {
    return {}
  }),
}))

const mocks = vi.hoisted(() => ({
  checkProfileAccess: vi.fn(),
  db: { user: { findUnique: vi.fn() } },
}))

vi.mock('@/server/db', () => ({ prisma: mocks.db }))
vi.mock('@/features/users/server/profile-access.service', async (importOriginal) => ({
  ...(await importOriginal<typeof ProfileAccess>()),
  checkProfileAccess: mocks.checkProfileAccess,
}))

const VIEWER_ID = '00000000-0000-4000-a000-000000000001'
const OWNER_ID = '00000000-0000-4000-a000-000000000002'

function createCaller(viewerId: string | null) {
  return mobilePreferencesRouter.createCaller({
    session: viewerId
      ? {
          user: {
            id: viewerId,
            email: 'viewer@example.com',
            name: 'Viewer',
            role: Role.USER,
            permissions: [],
            showNsfw: false,
          },
        }
      : null,
    viewerId,
    prisma,
    headers: new Headers(),
    apiKey: null,
  })
}

describe('mobile preferences.profile', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.db.user.findUnique.mockResolvedValue({
      id: OWNER_ID,
      name: 'Owner',
      createdAt: new Date('2026-01-01T00:00:00Z'),
    })
  })

  it('refuses the profile when its owner blocked the viewer, like users.byId', async () => {
    mocks.checkProfileAccess.mockResolvedValue({
      accessible: false,
      reason: PROFILE_ACCESS_REASONS.BLOCKED_BY_OWNER,
    })

    await expect(createCaller(VIEWER_ID).profile({ userId: OWNER_ID })).rejects.toThrow(
      'This user profile is not accessible.',
    )
    expect(mocks.db.user.findUnique).not.toHaveBeenCalled()
  })

  it('returns the limited profile when the viewer blocked the owner', async () => {
    mocks.checkProfileAccess.mockResolvedValue({
      accessible: false,
      reason: PROFILE_ACCESS_REASONS.BLOCKED_BY_VIEWER,
    })

    await expect(createCaller(VIEWER_ID).profile({ userId: OWNER_ID })).resolves.toMatchObject({
      id: OWNER_ID,
      bio: null,
      _count: { listings: 0, votes: 0, comments: 0 },
      blockedByViewer: true,
    })
  })

  it('does not flag a private profile as blocked by the viewer', async () => {
    mocks.checkProfileAccess.mockResolvedValue({
      accessible: false,
      reason: PROFILE_ACCESS_REASONS.PRIVATE,
    })

    await expect(createCaller(VIEWER_ID).profile({ userId: OWNER_ID })).resolves.toMatchObject({
      id: OWNER_ID,
      blockedByViewer: false,
    })
  })

  it('returns the full profile unflagged when it is accessible', async () => {
    const access: ProfileAccessResult = {
      accessible: true,
      isBanned: false,
      canViewBannedUsers: false,
      isOwner: false,
      isMod: false,
      showNsfw: false,
      privacySettings: { ...PRIVATE_PROFILE_SETTINGS, profilePublic: true },
      hiddenUserIds: [],
    }
    mocks.checkProfileAccess.mockResolvedValue(access)

    await expect(createCaller(VIEWER_ID).profile({ userId: OWNER_ID })).resolves.toMatchObject({
      id: OWNER_ID,
      blockedByViewer: false,
    })
  })

  it('asks for a sign-in when no user is signed in', async () => {
    await expect(createCaller(null).profile({ userId: OWNER_ID })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    })

    expect(mocks.checkProfileAccess).not.toHaveBeenCalled()
  })
})
