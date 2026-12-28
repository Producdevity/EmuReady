import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NotificationCategory, NotificationType } from '@orm'

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  listInbox: vi.fn(),
  findUser: vi.fn(),
  submittedFlags: vi.fn(),
  rows: {} as Record<string, unknown[]>,
}))

const models = [
  'listing',
  'pcListing',
  'comment',
  'pcListingComment',
  'vote',
  'pcListingVote',
  'commentVote',
  'pcListingCommentVote',
] as const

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
    userFlag: { findMany: mocks.submittedFlags },
    ...Object.fromEntries(
      models.map((model) => [
        model,
        {
          findMany: vi.fn(async (args: { where: Record<string, string> }) =>
            Object.values(args.where).includes('user-1') ? (mocks.rows[model] ?? []) : [],
          ),
        },
      ]),
    ),
  },
}))

const { GET } = await import('./route')

const createdAt = new Date('2026-12-08T10:00:00Z')

describe('GET /api/account/export', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.auth.mockResolvedValue({ userId: 'user_clerk' })
    mocks.findUser.mockResolvedValue({ id: 'user-1', clerkId: 'user_clerk' })
    mocks.rows = {}
    mocks.submittedFlags.mockResolvedValue([])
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

  it('exports Handheld and PC Report content, comments, votes and comment votes', async () => {
    mocks.rows = Object.fromEntries(models.map((model) => [model, [{ id: `${model}-1` }]]))

    const body = await (await GET()).json()

    expect(body.content).toMatchObject({
      listings: [{ id: 'listing-1' }],
      pcListings: [{ id: 'pcListing-1' }],
      comments: [{ id: 'comment-1' }],
      pcComments: [{ id: 'pcListingComment-1' }],
      votes: [{ id: 'vote-1' }],
      pcVotes: [{ id: 'pcListingVote-1' }],
      commentVotes: [{ id: 'commentVote-1' }],
      pcCommentVotes: [{ id: 'pcListingCommentVote-1' }],
    })
    expect(body.userData.statistics).toMatchObject({
      totalPcComments: 1,
      totalPcVotes: 1,
      totalPcCommentVotes: 1,
    })
  })

  it('exports submitted user flags without reporter or moderator details', async () => {
    mocks.submittedFlags.mockResolvedValue([{ id: 'flag-1', description: 'Details' }])
    const body = await (await GET()).json()

    expect(mocks.submittedFlags).toHaveBeenCalledExactlyOnceWith({
      where: { reportedById: 'user-1' },
      select: {
        id: true,
        userId: true,
        reason: true,
        description: true,
        status: true,
        createdAt: true,
      },
    })
    expect(body.content.userFlags).toEqual([{ id: 'flag-1', description: 'Details' }])
  })

  it('reads no notifications for an unknown user', async () => {
    mocks.findUser.mockResolvedValue(null)

    const response = await GET()

    expect(response.status).toBe(404)
    expect(mocks.listInbox).not.toHaveBeenCalled()
  })
})
