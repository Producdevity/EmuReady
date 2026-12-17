import { describe, expect, it } from 'vitest'
import { NotificationCategory, NotificationType } from '@orm/client'
import { createUser, db, inbox, setupNotificationDatabase } from './notifications.fixtures'

setupNotificationDatabase()

// Legacy rows (no params) render their own title, which names the row in the assertions.
async function createInboxRows(
  userId: string,
  rows: { title: string; minutesAgo: number; isRead?: boolean; category?: NotificationCategory }[],
) {
  await db.notification.createMany({
    data: rows.map((row) => ({
      userId,
      type: NotificationType.FEATURE_ANNOUNCEMENT,
      category: row.category ?? NotificationCategory.SYSTEM,
      title: row.title,
      message: 'Message',
      isRead: row.isRead ?? false,
      lastEventAt: new Date(Date.now() - row.minutesAgo * 60_000),
    })),
  })
}

function titles(page: Awaited<ReturnType<typeof inbox.list>>) {
  return page.notifications.map((item) => item.title)
}

describe('listing the inbox', () => {
  it('returns the newest notifications first and reports the requested page position', async () => {
    const user = await createUser('reader')
    await createInboxRows(
      user.id,
      [5, 4, 3, 2, 1].map((minutesAgo) => ({ title: `n${minutesAgo}`, minutesAgo })),
    )

    const first = await inbox.list(user.id, { limit: 2 })
    const last = await inbox.list(user.id, { limit: 2, page: 3 })
    const beyond = await inbox.list(user.id, { limit: 2, page: 4 })

    expect(titles(first)).toEqual(['n1', 'n2'])
    expect(first.pagination).toMatchObject({ total: 5, page: 1, offset: 0, pages: 3 })
    expect(titles(last)).toEqual(['n5'])
    expect(last.pagination).toMatchObject({
      total: 5,
      page: 3,
      offset: 4,
      pages: 3,
      hasNextPage: false,
      hasPreviousPage: true,
    })
    expect(titles(beyond)).toEqual([])
  })

  it('does not repeat or skip a notification across pages', async () => {
    const user = await createUser('pager')
    const sameMoment = new Date()
    await db.notification.createMany({
      data: Array.from({ length: 5 }, (_, index) => ({
        userId: user.id,
        type: NotificationType.FEATURE_ANNOUNCEMENT,
        category: NotificationCategory.SYSTEM,
        title: `same-${index}`,
        message: 'Message',
        lastEventAt: sameMoment,
      })),
    })

    const pages = await Promise.all(
      [1, 2, 3].map((page) => inbox.list(user.id, { limit: 2, page })),
    )

    const seen = pages.flatMap(titles)
    expect(new Set(seen).size).toBe(5)
  })

  it('lists an empty inbox as an empty first page', async () => {
    const user = await createUser('empty')

    const page = await inbox.list(user.id, { limit: 20 })

    expect(page.notifications).toEqual([])
    expect(page.pagination).toMatchObject({ total: 0, pages: 0, hasNextPage: false })
  })

  it('filters by read state and category and counts unread notifications', async () => {
    const user = await createUser('filter')
    await createInboxRows(user.id, [
      { title: 'unread system', minutesAgo: 4 },
      { title: 'read system', minutesAgo: 3, isRead: true },
      { title: 'unread social', minutesAgo: 2, category: NotificationCategory.SOCIAL },
      { title: 'read social', minutesAgo: 1, isRead: true, category: NotificationCategory.SOCIAL },
    ])

    const unread = await inbox.list(user.id, { limit: 10, isRead: false })
    const social = await inbox.list(user.id, { limit: 10, category: NotificationCategory.SOCIAL })
    const readSocial = await inbox.list(user.id, {
      limit: 10,
      isRead: true,
      category: NotificationCategory.SOCIAL,
    })

    expect(titles(unread)).toEqual(['unread social', 'unread system'])
    expect(unread.pagination.total).toBe(2)
    expect(titles(social)).toEqual(['read social', 'unread social'])
    expect(titles(readSocial)).toEqual(['read social'])
    expect(await inbox.unreadCount(user.id)).toBe(2)
  })

  it('lists only the notifications of the requested user', async () => {
    const [mine, theirs] = [await createUser('mine'), await createUser('theirs')]
    await createInboxRows(mine.id, [{ title: 'mine', minutesAgo: 1 }])
    await createInboxRows(theirs.id, [{ title: 'theirs', minutesAgo: 1 }])

    const page = await inbox.list(mine.id, { limit: 10 })

    expect(titles(page)).toEqual(['mine'])
    expect(page.pagination.total).toBe(1)
  })
})
