import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationCategory, NotificationType } from '@orm'

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  listInbox: vi.fn(),
  findUser: vi.fn(),
  findMany: vi.fn(),
}))

vi.mock('next/server', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('next/server')
  return { ...actual, connection: vi.fn() }
})

vi.mock('@clerk/nextjs/server', () => ({ auth: mocks.auth }))

vi.mock('@/features/notifications/server/inbox/notification-inbox.service', () => ({
  NotificationInboxService: class {
    list = mocks.listInbox
  },
}))

vi.mock('@/server/db', () => ({
  prisma: {
    user: { findUnique: mocks.findUser },
    listing: { findMany: mocks.findMany },
    pcListing: { findMany: mocks.findMany },
    comment: { findMany: mocks.findMany },
    vote: { findMany: mocks.findMany },
    commentVote: { findMany: mocks.findMany },
  },
}))

const { GET } = await import('./route')

const createdAt = new Date('2026-12-08T10:00:00Z')

describe('GET /api/account/export', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.auth.mockResolvedValue({ userId: 'user_clerk' })
    mocks.findUser.mockResolvedValue({ id: 'user-1', clerkId: 'user_clerk' })
    mocks.findMany.mockResolvedValue([])
    mocks.listInbox.mockResolvedValue({
      notifications: [
        {
          id: 'notification-1',
          type: NotificationType.LISTING_COMMENT,
          category: NotificationCategory.ENGAGEMENT,
          title: 'New comment on your Handheld Report',
          message: 'Alice commented on your Handheld Report.',
          actionUrl: '/listings/report-1#comment-comment-1',
          metadata: null,
          isRead: false,
          createdAt,
        },
      ],
      pagination: {},
    })
  })

  it("exports the user's 100 most recent notifications as rendered in the inbox", async () => {
    const response = await GET()
    const body = await response.json()

    expect(response.status).toBe(200)
    expect(mocks.listInbox).toHaveBeenCalledWith('user-1', { limit: 100 })
    expect(body.content.notifications).toEqual([
      {
        id: 'notification-1',
        type: NotificationType.LISTING_COMMENT,
        title: 'New comment on your Handheld Report',
        message: 'Alice commented on your Handheld Report.',
        actionUrl: '/listings/report-1#comment-comment-1',
        isRead: false,
        createdAt: createdAt.toISOString(),
      },
    ])
  })

  it('reads no notifications for an unknown user', async () => {
    mocks.findUser.mockResolvedValue(null)

    const response = await GET()

    expect(response.status).toBe(404)
    expect(mocks.listInbox).not.toHaveBeenCalled()
  })
})
