import { afterAll, describe, expect, it } from 'vitest'
import { notificationsRouter } from '@/server/api/routers/notifications'
import { NotificationPreferencesRepository } from '@/server/repositories/notification-preferences.repository'
import { NotificationType, Role } from '@orm/client'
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

describe('bulk preference updates', () => {
  it('sets every type, and stores one row when two types share a preference', async () => {
    const user = await fixtures.createUser()
    const caller = notificationsRouter.createCaller({
      prisma: db,
      headers: new Headers(),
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
    })

    await caller.bulkUpdatePreferences({
      types: [
        NotificationType.COMMENT_REPLY,
        NotificationType.LISTING_COMMENT,
        NotificationType.LISTING_COMMENT,
      ],
      inAppEnabled: false,
    })

    const preferences = await repository.list(user.id)
    expect(preferences.map(({ type, inAppEnabled }) => ({ type, inAppEnabled }))).toEqual([
      { type: NotificationType.LISTING_COMMENT, inAppEnabled: false },
      { type: NotificationType.COMMENT_REPLY, inAppEnabled: false },
    ])
  })
})
