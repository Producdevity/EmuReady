import { afterAll, describe, expect, it } from 'vitest'
import { PrivacySettingsSchema } from '@/features/social/shared/privacy.schemas'
import { mobilePreferencesRouter } from '@/server/api/routers/mobile/preferences'
import { userPreferencesRouter } from '@/server/api/routers/userPreferences'
import { type User } from '@orm'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('mobile-privacy')
const { db, createUser } = fixtures
afterAll(fixtures.cleanup)

function context(user: User) {
  return {
    prisma: db,
    headers: new Headers(),
    apiKey: null,
    viewerId: user.id,
    session: { user: { ...user, permissions: [], showNsfw: false } },
  }
}

describe('shared privacy preferences', () => {
  it('reads database defaults without creating a row and exchanges every setting with the website', async () => {
    const owner = await createUser()
    const where = { userId: owner.id }
    const mobile = mobilePreferencesRouter.createCaller(context(owner))
    const web = userPreferencesRouter.createCaller(context(owner))
    const defaults = await mobile.privacy()
    expect(await db.userSettings.findUnique({ where })).toBeNull()
    const settings = await db.userSettings.create({
      data: { ...where, showNsfw: true, defaultToUserSocs: true, notifyOnNewListings: false },
    })
    expect(defaults).toEqual(PrivacySettingsSchema.parse(settings))
    await web.update({ bio: 'Preserve me', defaultToUserDevices: true })
    const changed = {
      profilePublic: false,
      showActivityInFeed: false,
      showVotingActivity: false,
      bookmarksVisible: true,
      allowFollows: false,
      allowFriendRequests: false,
      followersVisible: false,
      followingVisible: false,
      followedGamesVisible: false,
    }
    expect(await mobile.updatePrivacy(changed)).toEqual(changed)
    expect(await web.get()).toMatchObject({
      ...changed,
      bio: 'Preserve me',
      showNsfw: true,
      defaultToUserDevices: true,
      defaultToUserSocs: true,
    })
    expect(await db.userSettings.findUniqueOrThrow({ where })).toMatchObject({
      notifyOnNewListings: false,
      lastUsedDeviceId: settings.lastUsedDeviceId,
    })
    await web.update({ profilePublic: true })
    expect(await mobile.privacy()).toEqual({ ...changed, profilePublic: true })
  })

  it('keeps disjoint first writes and subsequent edits from both clients', async () => {
    const owner = await createUser()
    const mobile = mobilePreferencesRouter.createCaller(context(owner))
    const web = userPreferencesRouter.createCaller(context(owner))
    await Promise.all([
      mobile.updatePrivacy({ allowFollows: false }),
      mobile.updatePrivacy({ bookmarksVisible: true }),
    ])
    await Promise.all([
      mobile.updatePrivacy({ followingVisible: false }),
      web.update({ showVotingActivity: false }),
    ])
    expect(await mobile.privacy()).toMatchObject({
      allowFollows: false,
      bookmarksVisible: true,
      followingVisible: false,
      showVotingActivity: false,
    })
  })
})
