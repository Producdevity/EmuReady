import { describe, expect, it, vi } from 'vitest'
import { type NotificationParams } from '@/features/notifications/shared/notification-params.schemas'
import { notificationsRouter } from '@/server/api/routers/notifications'
import { recordCommentCreated } from '@/server/notifications/events/comment-events'
import { recordReportDecision } from '@/server/notifications/events/report-events'
import { recordUserBanned } from '@/server/notifications/events/user-events'
import { ApprovalStatus, NotificationCategory, NotificationType, type User } from '@orm/client'
import {
  createHandheldReport,
  createUser,
  db,
  drain,
  inbox,
  setupNotificationDatabase,
} from './notifications.fixtures'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn() }))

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

describe('changing the inbox', () => {
  it('marks and deletes only the user’s own notifications', async () => {
    const [owner, other] = [await createUser('owner'), await createUser('other')]
    await createInboxRows(owner.id, [{ title: 'mine', minutesAgo: 1 }])
    const { id } = await db.notification.findFirstOrThrow({ where: { userId: owner.id } })

    await expect(inbox.markRead(other.id, id)).rejects.toMatchObject({ kind: 'NOT_FOUND' })
    await inbox.delete(other.id, id)
    expect(await inbox.unreadCount(owner.id)).toBe(1)

    await inbox.markRead(owner.id, id)
    await inbox.markRead(owner.id, id)
    expect(await inbox.unreadCount(owner.id)).toBe(0)
    await inbox.delete(owner.id, id)
    expect(await db.notification.count({ where: { id } })).toBe(0)
  })
})

describe('listing the inbox with details', () => {
  async function commentNotification(commentAuthor: User, content = 'Which driver?') {
    const reader = await createUser('reader')
    const { listing, game } = await createHandheldReport(reader)
    const comment = await db.comment.create({
      data: { listingId: listing.id, userId: commentAuthor.id, content },
    })
    const params: NotificationParams = {
      kind: 'report',
      report: {
        reportType: 'handheld',
        id: listing.id,
        gameTitle: game.title,
        hardware: 'Test Pocket 5',
        emulator: 'Dolphin',
      },
      commentId: comment.id,
    }
    await db.notification.create({
      data: {
        userId: reader.id,
        type: NotificationType.LISTING_COMMENT,
        category: NotificationCategory.ENGAGEMENT,
        params,
        actors: { create: { userId: commentAuthor.id } },
      },
    })
    return { reader, comment, listing, game }
  }

  async function details(reader: User) {
    const page = await inbox.listWithDetails(reader.id, { limit: 10 })
    return page.notifications[0]?.details
  }

  it('adds the person, the report, its game and the newest comment', async () => {
    const author = await createUser('commenter')
    const { reader, comment, listing, game } = await commentNotification(author)

    expect(await details(reader)).toMatchObject({
      actor: { id: author.id, name: 'commenter' },
      actorCount: 1,
      game: { id: game.id },
      report: { type: 'handheld', id: listing.id, gameTitle: game.title },
      comment: { id: comment.id, content: 'Which driver?' },
    })
  })

  it('leaves out a deleted comment', async () => {
    const { reader, comment } = await commentNotification(await createUser('commenter'))
    await db.comment.update({ where: { id: comment.id }, data: { deletedAt: new Date() } })

    expect(await details(reader)).toMatchObject({ comment: null })
  })

  it('leaves out the comment of a user who is blocked either way', async () => {
    const [blocked, blocker] = [await createUser('blocked'), await createUser('blocker')]
    const first = await commentNotification(blocked)
    const second = await commentNotification(blocker)
    await db.userBlock.createMany({
      data: [
        { blockerId: first.reader.id, blockedId: blocked.id },
        { blockerId: blocker.id, blockedId: second.reader.id },
      ],
    })

    expect(await details(first.reader)).toMatchObject({ comment: null })
    expect(await details(second.reader)).toMatchObject({ comment: null })
  })

  it('leaves out the comment of a banned user', async () => {
    const [author, moderator] = [await createUser('banned'), await createUser('moderator')]
    const { reader } = await commentNotification(author)
    await db.userBan.create({
      data: { userId: author.id, bannedById: moderator.id, reason: 'Spam' },
    })

    expect(await details(reader)).toMatchObject({ comment: null })
  })

  it('searches the game, the person and written titles', async () => {
    const { reader } = await commentNotification(await createUser('LunaPad'))
    await createInboxRows(reader.id, [{ title: 'Maintenance on Sunday', minutesAgo: 1 }])
    const search = async (text: string) =>
      (await inbox.listWithDetails(reader.id, { limit: 10, search: text })).pagination.total

    expect(await search('metroid')).toBe(1)
    expect(await search('lunapad')).toBe(1)
    expect(await search('maintenance')).toBe(1)
    expect(await search('nothing like this')).toBe(0)
  })
})

describe('the acting person', () => {
  async function read(reader: User, search?: string) {
    const caller = notificationsRouter.createCaller({
      prisma: db,
      headers: new Headers(),
      session: {
        user: {
          id: reader.id,
          name: reader.name,
          email: reader.email,
          role: reader.role,
          permissions: [],
          showNsfw: false,
        },
      },
    })
    return (await caller.get({ search })).notifications
  }

  it('is hidden when staff ban the reader', async () => {
    const [reader, moderator] = [await createUser('reader'), await createUser('Quillmod')]
    await db.$transaction((tx) =>
      recordUserBanned(tx, { userId: reader.id, actorId: moderator.id, expiresAt: null }),
    )
    await drain()

    const [ban] = await read(reader)
    expect(ban).toMatchObject({
      type: NotificationType.USER_BANNED,
      details: { actor: null, actorCount: 0 },
    })
    expect(JSON.stringify(ban)).not.toMatch(/Quillmod/)
    expect(JSON.stringify(ban)).not.toContain(moderator.id)
    expect(await read(reader, 'quillmod')).toEqual([])
  })

  it('is hidden when staff reject a report of the reader', async () => {
    const [reader, moderator] = [await createUser('reader'), await createUser('Quillmod')]
    const { listing } = await createHandheldReport(reader)
    await db.$transaction((tx) =>
      recordReportDecision(tx, {
        reportType: 'handheld',
        reportId: listing.id,
        actorId: moderator.id,
        status: ApprovalStatus.REJECTED,
        reason: 'Not enough detail',
      }),
    )
    await drain()

    const [rejection] = await read(reader)
    expect(rejection).toMatchObject({
      type: NotificationType.LISTING_REJECTED,
      details: { actor: null, actorCount: 0, reason: 'Not enough detail' },
    })
    expect(JSON.stringify(rejection)).not.toMatch(/Quillmod/)
    expect(JSON.stringify(rejection)).not.toContain(moderator.id)
    expect(await read(reader, 'quillmod')).toEqual([])
  })

  it('is shown for a comment and can be searched', async () => {
    const [reader, commenter] = [await createUser('reader'), await createUser('LunaPad')]
    const { listing } = await createHandheldReport(reader)
    const comment = await db.comment.create({
      data: { listingId: listing.id, userId: commenter.id, content: 'Which driver?' },
    })
    await db.$transaction((tx) =>
      recordCommentCreated(tx, {
        listingType: 'handheld',
        reportId: listing.id,
        commentId: comment.id,
        userId: commenter.id,
        parentId: null,
      }),
    )
    await drain()

    expect(await read(reader, 'lunapad')).toMatchObject([
      { details: { actor: { id: commenter.id, name: 'LunaPad' }, actorCount: 1 } },
    ])
  })
})
