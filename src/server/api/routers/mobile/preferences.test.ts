import { describe, expect, it, vi } from 'vitest'
import { UpdatePrivacySchema } from '@/features/social/shared/privacy.schemas'
import { prisma } from '@/server/db'
import { Role } from '@orm'
import { mobilePreferencesRouter } from './preferences'

const { findUnique, upsert } = vi.hoisted(() => ({ findUnique: vi.fn(), upsert: vi.fn() }))
vi.mock('@/server/db', () => ({ prisma: { user: { findUnique }, userSettings: { upsert } } }))

function preferences(id: string | null) {
  return mobilePreferencesRouter.createCaller({
    prisma,
    headers: new Headers(),
    apiKey: null,
    viewerId: id,
    session: id
      ? { user: { id, role: Role.USER, email: null, name: null, permissions: [], showNsfw: false } }
      : null,
  })
}

describe('privacy preferences', () => {
  it('requires a session to read or edit', async () => {
    const caller = preferences(null)
    await expect(caller.privacy()).rejects.toMatchObject({ code: 'UNAUTHORIZED' })
    await expect(caller.updatePrivacy({ profilePublic: true })).rejects.toMatchObject({
      code: 'UNAUTHORIZED',
    })
  })

  it('returns only the nine defaults for a user without settings', async () => {
    findUnique.mockResolvedValue({ settings: null })
    const caller = preferences(crypto.randomUUID())
    const defaults = {
      profilePublic: true,
      showActivityInFeed: true,
      showVotingActivity: true,
      bookmarksVisible: false,
      allowFollows: true,
      allowFriendRequests: true,
      followersVisible: true,
      followingVisible: true,
      followedGamesVisible: true,
    }
    expect(await caller.privacy()).toEqual(defaults)
    expect(await caller.updatePrivacy({})).toEqual(defaults)
  })

  it('patches only the session user and returns just the privacy fields', async () => {
    const userId = crypto.randomUUID()
    const caller = preferences(userId)
    findUnique.mockResolvedValue({ settings: null })
    const patch = { allowFollows: false, bookmarksVisible: true }
    const settings = { ...(await caller.privacy()), ...patch }
    upsert.mockResolvedValue({ ...settings, showNsfw: true })
    expect(await caller.updatePrivacy(patch)).toEqual(settings)
    expect(upsert).toHaveBeenCalledWith({
      where: { userId },
      create: { userId, ...patch },
      update: patch,
      select: Object.fromEntries(Object.keys(settings).map((key) => [key, true])),
    })
  })

  it('distinguishes a missing account from a missing settings row', async () => {
    findUnique.mockResolvedValue(null)
    await expect(preferences(crypto.randomUUID()).privacy()).rejects.toMatchObject({
      code: 'NOT_FOUND',
    })
  })

  it('does not coerce strings into boolean settings', () => {
    expect(UpdatePrivacySchema.safeParse({ showVotingActivity: 'false' }).success).toBe(false)
  })

  it.each([{ userId: crypto.randomUUID() }, { bio: 'overwrite' }, { showNsfw: true }])(
    'rejects invalid patches %o',
    async (extra) => {
      const input = { profilePublic: false, ...extra }
      await expect(preferences(crypto.randomUUID()).updatePrivacy(input)).rejects.toMatchObject({
        code: 'BAD_REQUEST',
      })
    },
  )
})
