import { afterAll, describe, expect, it } from 'vitest'
import { NotificationPreferencesRepository } from '@/server/repositories/notification-preferences.repository'
import { NotificationType } from '@orm/client'
import { createRepositoryFixtures } from './repository.fixtures'

const fixtures = createRepositoryFixtures('notification-preferences')
const { db } = fixtures
const repository = new NotificationPreferencesRepository(db)

afterAll(fixtures.cleanup)

describe('notification type preferences', () => {
  it('lists only the user preferences, ordered by type', async () => {
    const user = await fixtures.createUser()
    const other = await fixtures.createUser()
    await repository.upsertPreference(user.id, NotificationType.LISTING_VOTE_UP, {
      inAppEnabled: true,
    })
    await repository.upsertPreference(user.id, NotificationType.COMMENT_REPLY, {
      inAppEnabled: false,
    })
    await repository.upsertPreference(other.id, NotificationType.LISTING_COMMENT, {
      inAppEnabled: true,
    })

    const preferences = await repository.list(user.id)

    expect(preferences.map((preference) => preference.type)).toEqual([
      NotificationType.LISTING_VOTE_UP,
      NotificationType.COMMENT_REPLY,
    ])
    expect(preferences.every((preference) => preference.userId === user.id)).toBe(true)
    expect(await repository.list(crypto.randomUUID())).toEqual([])
  })

  it('creates a preference with defaults that depend on the notification type', async () => {
    const user = await fixtures.createUser()

    const onByDefault = await repository.upsertPreference(
      user.id,
      NotificationType.LISTING_COMMENT,
      {},
    )
    const offByDefault = await repository.upsertPreference(
      user.id,
      NotificationType.LISTING_VOTE_DOWN,
      {},
    )

    expect(onByDefault).toMatchObject({ inAppEnabled: true, emailEnabled: false })
    expect(offByDefault).toMatchObject({ inAppEnabled: false, emailEnabled: false })
  })

  it('keeps one row per user and type and changes only the given channel', async () => {
    const user = await fixtures.createUser()
    await repository.upsertPreference(user.id, NotificationType.COMMENT_REPLY, {
      inAppEnabled: false,
      emailEnabled: true,
    })

    await repository.upsertPreference(user.id, NotificationType.COMMENT_REPLY, {
      inAppEnabled: true,
    })
    await repository.upsertPreference(user.id, NotificationType.COMMENT_REPLY, {})

    const rows = await db.notificationPreference.findMany({ where: { userId: user.id } })
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ inAppEnabled: true, emailEnabled: true })
  })
})

describe('report notification preferences', () => {
  async function createReport() {
    const author = await fixtures.createUser()
    const game = await fixtures.createGame()
    const device = await fixtures.createDevice()
    const catalog = await fixtures.createReportCatalog()
    return fixtures.createListing(
      catalog,
      { gameId: game.id, deviceId: device.id },
      {
        authorId: author.id,
      },
    )
  }

  it('returns null until a preference is stored for that user and report', async () => {
    const user = await fixtures.createUser()
    const other = await fixtures.createUser()
    const report = await createReport()
    await repository.upsertListingPreference(other.id, report.id, false)

    expect(await repository.getListingPreference(user.id, report.id)).toBeNull()
  })

  it('stores, reads and flips the preference without creating a second row', async () => {
    const user = await fixtures.createUser()
    const report = await createReport()

    await repository.upsertListingPreference(user.id, report.id, false)
    expect(await repository.getListingPreference(user.id, report.id)).toMatchObject({
      isEnabled: false,
    })

    await repository.upsertListingPreference(user.id, report.id, true)

    expect(await repository.getListingPreference(user.id, report.id)).toMatchObject({
      isEnabled: true,
    })
    expect(await db.listingNotificationPreference.count({ where: { userId: user.id } })).toBe(1)
  })
})
