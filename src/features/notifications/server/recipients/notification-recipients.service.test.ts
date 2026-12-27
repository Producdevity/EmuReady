import { beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest'
import { prisma } from '@/server/db'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  NotificationType,
  ReportStatus,
} from '@orm/client'
import { NotificationFanoutRepository } from './notification-fanout.repository'
import { NotificationRecipientsService } from './notification-recipients.service'
import {
  NotificationSubjectRepository,
  type ReportSubject,
} from './notification-subject.repository'
import type { NotificationEventInput } from '@/features/notifications/shared/notification-events.schemas'

const handheldReport: ReportSubject = {
  subjectType: NotificationSubjectType.LISTING,
  authorId: 'author-1',
  status: ApprovalStatus.APPROVED,
  gameId: 'game-1',
  device: { id: 'device-1', name: 'Retroid Pocket 5' },
  soc: { id: 'soc-1', name: 'Qualcomm Snapdragon 865' },
  snapshot: {
    reportType: 'handheld',
    id: 'listing-1',
    gameTitle: 'Metroid Prime',
    hardware: 'Retroid Pocket 5',
    emulator: 'Dolphin',
  },
}

let findReport: MockInstance<NotificationSubjectRepository['findReport']>
let findComment: MockInstance<NotificationSubjectRepository['findComment']>
let claimFanout: MockInstance<NotificationFanoutRepository['claim']>

beforeEach(() => {
  vi.clearAllMocks()
  findReport = vi
    .spyOn(NotificationSubjectRepository.prototype, 'findReport')
    .mockResolvedValue(handheldReport)
  findComment = vi.spyOn(NotificationSubjectRepository.prototype, 'findComment')
  claimFanout = vi.spyOn(NotificationFanoutRepository.prototype, 'claim').mockResolvedValue(true)
})

function service() {
  return new NotificationRecipientsService(prisma)
}

describe('NotificationRecipientsService', () => {
  it('plans a downvote notice for the author with the block and ban filters set', async () => {
    const drafts = await service().plan('event-1', {
      type: NotificationEventType.LISTING_VOTED,
      actorId: 'voter-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: { value: false },
    })

    expect(drafts).toEqual([
      {
        eventId: 'event-1',
        audience: { kind: 'users', userIds: ['author-1'] },
        type: NotificationType.LISTING_VOTE_DOWN,
        groupKey: 'listing-vote-down:LISTING:listing-1',
        params: { kind: 'report', report: handheldReport.snapshot, commentId: null },
        actorId: 'voter-1',
        applyBanFilter: true,
        applyBlockFilter: true,
        skipBannedActor: true,
        mutedListingId: 'listing-1',
        mutedPcListingId: null,
      },
    ])
  })

  it.each<NotificationEventInput>([
    {
      type: NotificationEventType.LISTING_COMMENTED,
      subjectType: NotificationSubjectType.LISTING,
      actorId: null,
      subjectId: 'subject-1',
      params: { commentId: 'comment-1' },
    },
    {
      type: NotificationEventType.COMMENT_REPLIED,
      subjectType: NotificationSubjectType.LISTING,
      actorId: null,
      subjectId: 'subject-1',
      params: { commentId: 'reply-1', parentId: 'parent-1' },
    },
    {
      type: NotificationEventType.LISTING_VOTED,
      subjectType: NotificationSubjectType.LISTING,
      actorId: null,
      subjectId: 'subject-1',
      params: { value: true },
    },
    {
      type: NotificationEventType.COMMENT_VOTED,
      subjectType: NotificationSubjectType.COMMENT,
      actorId: null,
      subjectId: 'subject-1',
      params: { value: true },
    },
    {
      type: NotificationEventType.LISTING_DEVELOPER_VERIFIED,
      subjectType: NotificationSubjectType.LISTING,
      actorId: null,
      subjectId: 'subject-1',
      params: {},
    },
  ])('drops $type once the actor account is deleted', async (event) => {
    const drafts = await service().plan('event-1', event)

    expect(drafts).toEqual([])
    expect(findReport).not.toHaveBeenCalled()
    expect(findComment).not.toHaveBeenCalled()
  })

  it('still tells the author about an approval by a moderator whose account was deleted', async () => {
    const drafts = await service().plan('event-1', {
      type: NotificationEventType.LISTING_APPROVED,
      actorId: null,
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: {},
    })

    expect(drafts.map((draft) => [draft.audience, draft.type, draft.actorId])).toEqual([
      [{ kind: 'users', userIds: ['author-1'] }, NotificationType.LISTING_APPROVED, null],
    ])
  })

  it('notifies the parent comment author about a reply', async () => {
    findComment.mockResolvedValue({
      id: 'parent-1',
      authorId: 'parent-author',
      reportSubjectType: NotificationSubjectType.LISTING,
      reportId: 'listing-1',
    })

    const drafts = await service().plan('event-1', {
      type: NotificationEventType.COMMENT_REPLIED,
      actorId: 'replier-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: { commentId: 'reply-1', parentId: 'parent-1' },
    })

    expect(findComment).toHaveBeenCalledWith(NotificationSubjectType.COMMENT, 'parent-1')
    expect(drafts).toEqual([
      expect.objectContaining({
        audience: { kind: 'users', userIds: ['parent-author'] },
        type: NotificationType.COMMENT_REPLY,
        groupKey: 'reply:parent-1',
        params: { kind: 'report', report: handheldReport.snapshot, commentId: 'reply-1' },
      }),
    ])
  })

  it('tells only the author about an approval', async () => {
    const drafts = await service().plan('event-1', {
      type: NotificationEventType.LISTING_APPROVED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: {},
    })

    expect(drafts.map((draft) => [draft.audience, draft.type, draft.actorId])).toEqual([
      [{ kind: 'users', userIds: ['author-1'] }, NotificationType.LISTING_APPROVED, 'moderator-1'],
    ])
  })

  it('tells the author about an approval of a report rejected again since', async () => {
    findReport.mockResolvedValue({ ...handheldReport, status: ApprovalStatus.REJECTED })

    const drafts = await service().plan('event-1', {
      type: NotificationEventType.LISTING_APPROVED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: {},
    })

    expect(drafts).toEqual([
      expect.objectContaining({
        audience: { kind: 'users', userIds: ['author-1'] },
        type: NotificationType.LISTING_APPROVED,
        actorId: 'moderator-1',
      }),
    ])
  })

  it('tells game followers, device and SoC owners about a published report, as its author', async () => {
    const drafts = await service().plan('event-1', {
      type: NotificationEventType.LISTING_PUBLISHED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: {},
    })

    expect(drafts.map((draft) => [draft.audience, draft.type, draft.actorId])).toEqual([
      [
        { kind: 'game_followers', targetId: 'game-1' },
        NotificationType.FOLLOWED_GAME_NEW_LISTING,
        'author-1',
      ],
      [{ kind: 'device', targetId: 'device-1' }, NotificationType.NEW_DEVICE_LISTING, 'author-1'],
      [{ kind: 'soc', targetId: 'soc-1' }, NotificationType.NEW_SOC_LISTING, 'author-1'],
    ])
    expect(drafts.every((draft) => draft.applyBlockFilter && draft.skipBannedActor)).toBe(true)
    expect(claimFanout).toHaveBeenCalledExactlyOnceWith(
      NotificationSubjectType.LISTING,
      'listing-1',
      'event-1',
    )
  })

  it('notifies nobody when an earlier publication of the report holds the claim', async () => {
    claimFanout.mockResolvedValue(false)

    const drafts = await service().plan('event-2', {
      type: NotificationEventType.LISTING_PUBLISHED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: {},
    })

    expect(drafts).toEqual([])
  })

  it('notifies nobody about a published report that is no longer approved', async () => {
    findReport.mockResolvedValue({ ...handheldReport, status: ApprovalStatus.REJECTED })

    const drafts = await service().plan('event-1', {
      type: NotificationEventType.LISTING_PUBLISHED,
      actorId: 'author-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: {},
    })

    expect(drafts).toEqual([])
    expect(claimFanout).not.toHaveBeenCalled()
  })

  it('groups new-report notices per game, device and SoC and report kind', async () => {
    const drafts = await service().plan('event-1', {
      type: NotificationEventType.LISTING_PUBLISHED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: {},
    })

    expect(drafts.map((draft) => [draft.groupKey, draft.params])).toEqual([
      [
        'new-reports:game:game-1:handheld',
        {
          kind: 'newReports',
          reportType: 'handheld',
          target: { kind: 'game', id: 'game-1', name: 'Metroid Prime' },
        },
      ],
      [
        'new-reports:device:device-1:handheld',
        {
          kind: 'newReports',
          reportType: 'handheld',
          target: { kind: 'device', id: 'device-1', name: 'Retroid Pocket 5' },
        },
      ],
      [
        'new-reports:soc:soc-1:handheld',
        {
          kind: 'newReports',
          reportType: 'handheld',
          target: { kind: 'soc', id: 'soc-1', name: 'Qualcomm Snapdragon 865' },
        },
      ],
    ])
  })

  it('tells only followers of the game about a published PC Report', async () => {
    findReport.mockResolvedValue({
      ...handheldReport,
      subjectType: NotificationSubjectType.PC_LISTING,
      device: null,
      soc: null,
      snapshot: { ...handheldReport.snapshot, reportType: 'pc', id: 'pc-1' },
    })

    const drafts = await service().plan('event-1', {
      type: NotificationEventType.LISTING_PUBLISHED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.PC_LISTING,
      subjectId: 'pc-1',
      params: {},
    })

    expect(drafts.map((draft) => [draft.type, draft.groupKey])).toEqual([
      [NotificationType.FOLLOWED_GAME_NEW_PC_LISTING, 'new-reports:game:game-1:pc'],
    ])
  })

  it('groups user flags separately for staff', async () => {
    const drafts = await service().plan('event-1', {
      type: NotificationEventType.ABUSE_REPORT_CREATED,
      actorId: 'reporter-1',
      subjectType: NotificationSubjectType.USER,
      subjectId: 'user-1',
      params: { abuseReportId: 'flag-1' },
    })
    expect(drafts).toMatchObject([
      {
        audience: { kind: 'staff' },
        type: NotificationType.REPORT_CREATED,
        groupKey: 'user-flags',
        params: { kind: 'userFlags' },
        applyBlockFilter: false,
      },
    ])
  })

  it('alerts staff about a new abuse report in one grouped row per moderator', async () => {
    const drafts = await service().plan('event-1', {
      type: NotificationEventType.ABUSE_REPORT_CREATED,
      actorId: 'reporter-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: { abuseReportId: 'abuse-1' },
    })

    expect(drafts).toEqual([
      expect.objectContaining({
        audience: { kind: 'staff' },
        type: NotificationType.REPORT_CREATED,
        groupKey: 'abuse-reports',
        params: { kind: 'abuseReports' },
        actorId: 'reporter-1',
        applyBanFilter: true,
        applyBlockFilter: false,
      }),
    ])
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
    const drafts = await service().plan('event-1', event)

    expect(drafts[0]).toMatchObject({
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

    const drafts = await service().plan('event-1', {
      type: NotificationEventType.LISTING_REJECTED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.PC_LISTING,
      subjectId: 'pc-1',
      params: { reason: null },
    })

    expect(drafts[0]).toMatchObject({
      mutedListingId: null,
      mutedPcListingId: 'pc-1',
    })
  })

  it('notifies nobody when the report was deleted', async () => {
    findReport.mockResolvedValue(null)

    const drafts = await service().plan('event-1', {
      type: NotificationEventType.LISTING_COMMENTED,
      actorId: 'commenter-1',
      subjectType: NotificationSubjectType.LISTING,
      subjectId: 'listing-1',
      params: { commentId: 'comment-1' },
    })

    expect(drafts).toEqual([])
  })

  it('sends a stable release to entitled users, the publisher included', async () => {
    const drafts = await service().plan('event-1', {
      type: NotificationEventType.RELEASE_PUBLISHED,
      actorId: 'admin-1',
      subjectType: NotificationSubjectType.RELEASE,
      subjectId: 'release-1',
      params: { versionName: '1.2.0' },
    })

    expect(drafts).toEqual([
      expect.objectContaining({
        audience: { kind: 'entitled' },
        type: NotificationType.FEATURE_ANNOUNCEMENT,
        params: { kind: 'release', versionName: '1.2.0' },
        actorId: null,
      }),
    ])
  })

  it('sends an announcement to every user, the sending admin included', async () => {
    const drafts = await service().plan('event-1', {
      type: NotificationEventType.ANNOUNCEMENT,
      actorId: 'admin-1',
      subjectType: null,
      subjectId: null,
      params: {
        notificationType: NotificationType.MAINTENANCE_NOTICE,
        title: 'Maintenance',
        message: 'Down for an hour',
        actionUrl: null,
      },
    })

    expect(drafts).toEqual([
      expect.objectContaining({
        audience: { kind: 'all' },
        type: NotificationType.MAINTENANCE_NOTICE,
        actorId: null,
      }),
    ])
  })

  it('reaches banned users about their own ban', async () => {
    const drafts = await service().plan('event-1', {
      type: NotificationEventType.USER_BANNED,
      actorId: 'moderator-1',
      subjectType: NotificationSubjectType.USER,
      subjectId: 'user-1',
      params: { expiresAt: null },
    })

    expect(drafts).toEqual([
      expect.objectContaining({
        audience: { kind: 'users', userIds: ['user-1'] },
        type: NotificationType.USER_BANNED,
        params: { kind: 'ban', expiresAt: null },
        applyBanFilter: false,
      }),
    ])
  })
})
