import { beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  NotificationType,
  type PrismaClient,
  ReportStatus,
} from '@orm/client'
import { NotificationRecipientRepository } from './notification-recipient.repository'
import { NotificationRecipientsService } from './notification-recipients.service'
import {
  NotificationSubjectRepository,
  type ReportSubject,
} from './notification-subject.repository'

const prisma = {} as PrismaClient

const handheldReport: ReportSubject = {
  subjectType: NotificationSubjectType.LISTING,
  authorId: 'author-1',
  status: ApprovalStatus.APPROVED,
  gameId: 'game-1',
  deviceId: 'device-1',
  socId: 'soc-1',
  snapshot: {
    reportType: 'handheld',
    id: 'listing-1',
    gameTitle: 'Metroid Prime',
    hardware: 'Retroid Pocket 5',
    emulator: 'Dolphin',
  },
}

let insert: MockInstance<NotificationRecipientRepository['insert']>
let findReport: MockInstance<NotificationSubjectRepository['findReport']>
let findComment: MockInstance<NotificationSubjectRepository['findComment']>

beforeEach(() => {
  vi.clearAllMocks()
  insert = vi.spyOn(NotificationRecipientRepository.prototype, 'insert').mockResolvedValue(1)
  findReport = vi
    .spyOn(NotificationSubjectRepository.prototype, 'findReport')
    .mockResolvedValue(handheldReport)
  findComment = vi.spyOn(NotificationSubjectRepository.prototype, 'findComment')
})

function service() {
  return new NotificationRecipientsService(prisma)
}

describe('NotificationRecipientsService', () => {
  it('groups report votes by direction and filters blocked voters', async () => {
    await service().deliver('event-1', {
      type: NotificationEventType.LISTING_VOTED,
      actorId: 'voter-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: { value: false },
    })

    expect(insert).toHaveBeenCalledWith({
      eventId: 'event-1',
      audience: { kind: 'users', userIds: ['author-1'] },
      type: NotificationType.LISTING_VOTE_DOWN,
      groupKey: 'listing-vote-down:LISTING:listing-1',
      params: { kind: 'report', report: handheldReport.snapshot, commentId: null },
      actorId: 'voter-1',
      applyBanFilter: true,
      applyBlockFilter: true,
      mutedListingId: 'listing-1',
      mutedPcListingId: null,
    })
  })

  it('notifies the parent comment author about a reply', async () => {
    findComment.mockResolvedValue({
      id: 'parent-1',
      authorId: 'parent-author',
      reportSubjectType: NotificationSubjectType.LISTING,
      reportId: 'listing-1',
    })

    await service().deliver('event-1', {
      type: NotificationEventType.COMMENT_REPLIED,
      actorId: 'replier-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: { commentId: 'reply-1', parentId: 'parent-1' },
    })

    expect(findComment).toHaveBeenCalledWith(NotificationSubjectType.COMMENT, 'parent-1')
    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        audience: { kind: 'users', userIds: ['parent-author'] },
        type: NotificationType.COMMENT_REPLY,
        groupKey: 'reply:parent-1',
        params: { kind: 'report', report: handheldReport.snapshot, commentId: 'reply-1' },
      }),
    )
  })

  it('notifies the author first, then game followers, device and SoC owners on approval', async () => {
    const count = await service().deliver('event-1', {
      type: NotificationEventType.LISTING_APPROVED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: {},
    })

    expect(count).toBe(4)
    expect(insert.mock.calls.map(([draft]) => [draft.audience, draft.type, draft.actorId])).toEqual(
      [
        [
          { kind: 'users', userIds: ['author-1'] },
          NotificationType.LISTING_APPROVED,
          'moderator-1',
        ],
        [
          { kind: 'game_followers', targetId: 'game-1' },
          NotificationType.FOLLOWED_GAME_NEW_LISTING,
          'author-1',
        ],
        [{ kind: 'device', targetId: 'device-1' }, NotificationType.NEW_DEVICE_LISTING, 'author-1'],
        [{ kind: 'soc', targetId: 'soc-1' }, NotificationType.NEW_SOC_LISTING, 'author-1'],
      ],
    )
    expect(insert.mock.calls.slice(1).every(([draft]) => draft.applyBlockFilter)).toBe(true)
  })

  it('never groups new-report notices, so each approved report keeps its own row', async () => {
    await service().deliver('event-1', {
      type: NotificationEventType.LISTING_APPROVED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: {},
    })

    expect(insert.mock.calls.map(([draft]) => draft.groupKey)).toEqual([null, null, null, null])
  })

  it.each([
    [
      'approval',
      {
        type: NotificationEventType.LISTING_APPROVED,
        actorId: 'moderator-1',
        subjectType: NotificationSubjectType.LISTING,
        subjectId: 'listing-1',
        params: {},
      },
    ],
    [
      'rejection',
      {
        type: NotificationEventType.LISTING_REJECTED,
        actorId: 'moderator-1',
        subjectType: NotificationSubjectType.LISTING,
        subjectId: 'listing-1',
        params: { reason: null },
      },
    ],
    [
      'developer verification',
      {
        type: NotificationEventType.LISTING_DEVELOPER_VERIFIED,
        actorId: 'developer-1',
        subjectType: NotificationSubjectType.LISTING,
        subjectId: 'listing-1',
        params: {},
      },
    ],
    [
      'abuse report resolution',
      {
        type: NotificationEventType.ABUSE_REPORT_RESOLVED,
        actorId: 'moderator-1',
        subjectType: NotificationSubjectType.LISTING,
        subjectId: 'listing-1',
        params: {
          abuseReportId: 'abuse-1',
          reporterId: 'reporter-1',
          status: ReportStatus.RESOLVED,
        },
      },
    ],
  ] as const)('honours the per-report mute for %s', async (_name, event) => {
    await service().deliver('event-1', event)

    expect(insert.mock.calls[0]?.[0]).toMatchObject({
      mutedListingId: 'listing-1',
      mutedPcListingId: null,
    })
  })

  it('honours the PC Report mute', async () => {
    findReport.mockResolvedValue({
      ...handheldReport,
      subjectType: NotificationSubjectType.PC_LISTING,
      snapshot: {
        reportType: 'pc',
        id: 'pc-1',
        gameTitle: 'Metroid Prime',
        hardware: 'Ryzen 7 / RTX 4070',
        emulator: 'Dolphin',
      },
    })

    await service().deliver('event-1', {
      type: NotificationEventType.LISTING_REJECTED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.PC_LISTING,
      subjectId: 'pc-1',
      params: { reason: null },
    })

    expect(insert.mock.calls[0]?.[0]).toMatchObject({
      mutedListingId: null,
      mutedPcListingId: 'pc-1',
    })
  })

  it('only tells the author when the report is no longer approved', async () => {
    findReport.mockResolvedValue({ ...handheldReport, status: ApprovalStatus.REJECTED })

    await service().deliver('event-1', {
      type: NotificationEventType.LISTING_APPROVED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: {},
    })

    expect(insert).toHaveBeenCalledTimes(1)
  })

  it('notifies nobody when the report was deleted', async () => {
    findReport.mockResolvedValue(null)

    const count = await service().deliver('event-1', {
      type: NotificationEventType.LISTING_COMMENTED,
      actorId: 'commenter-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: { commentId: 'comment-1' },
    })

    expect(count).toBe(0)
    expect(insert).not.toHaveBeenCalled()
  })

  it('reaches banned users about their own ban', async () => {
    await service().deliver('event-1', {
      type: NotificationEventType.USER_BANNED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.USER,
      subjectId: 'user-1',
      params: { expiresAt: null },
    })

    expect(insert).toHaveBeenCalledWith(
      expect.objectContaining({
        audience: { kind: 'users', userIds: ['user-1'] },
        type: NotificationType.USER_BANNED,
        params: { kind: 'ban', expiresAt: null },
        applyBanFilter: false,
      }),
    )
  })
})
