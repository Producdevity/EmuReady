import { type NotificationParams } from '@/features/notifications/shared/notification-params.schemas'
import { type NotificationEvent, type NotificationEventOf } from '@/schemas/notification-events'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  NotificationType,
} from '@orm'
import {
  type NotificationAudience,
  type NotificationDraft,
  NotificationRecipientRepository,
} from './notification-recipient.repository'
import {
  NotificationSubjectRepository,
  type ReportSubject,
} from './notification-subject.repository'

type DraftOptions = Partial<
  Pick<NotificationDraft, 'groupKey' | 'applyBanFilter' | 'applyBlockFilter' | 'actorId'>
> & { report?: ReportSubject }

const BROADCAST_CHUNK_SIZE = 1000

// Events whose audience can be every user. The worker delivers them outside a transaction, in
// chunks, and completes them afterwards.
export function isBroadcastEvent(type: NotificationEventType): boolean {
  return (
    type === NotificationEventType.RELEASE_PUBLISHED || type === NotificationEventType.ANNOUNCEMENT
  )
}

function users(...userIds: (string | null)[]): NotificationAudience {
  return { kind: 'users', userIds: userIds.filter((id): id is string => id !== null) }
}

// Resolves an event's recipients and writes their notifications. Audiences run in precedence
// order: a recipient reached by an earlier audience of the same event is skipped by later ones.
export class NotificationRecipientsService {
  private readonly subjects: NotificationSubjectRepository
  private readonly recipients: NotificationRecipientRepository

  // beforeBroadcastChunk runs before each chunk of a broadcast audience and throws to stop.
  constructor(
    prisma: PrismaRepositoryClient,
    private readonly beforeBroadcastChunk: () => Promise<void> = async () => {},
  ) {
    this.subjects = new NotificationSubjectRepository(prisma)
    this.recipients = new NotificationRecipientRepository(prisma)
  }

  async deliver(eventId: string, event: NotificationEvent): Promise<number> {
    switch (event.type) {
      case NotificationEventType.LISTING_COMMENTED:
      case NotificationEventType.LISTING_VOTED:
      case NotificationEventType.LISTING_DEVELOPER_VERIFIED:
        return this.notifyReportAuthor(eventId, event)
      case NotificationEventType.COMMENT_REPLIED:
        return this.notifyReplyTarget(eventId, event)
      case NotificationEventType.COMMENT_VOTED:
        return this.notifyCommentAuthor(eventId, event)
      case NotificationEventType.LISTING_APPROVED:
        return this.notifyApproval(eventId, event)
      case NotificationEventType.LISTING_REJECTED:
        return this.notifyRejection(eventId, event)
      case NotificationEventType.ABUSE_REPORT_RESOLVED:
        return this.notifyReporter(eventId, event)
      case NotificationEventType.USER_ROLE_CHANGED:
        return this.write(eventId, event, users(event.subjectId), NotificationType.ROLE_CHANGED, {
          kind: 'role',
          oldRole: event.params.oldRole,
          newRole: event.params.newRole,
        })
      case NotificationEventType.USER_BANNED:
        return this.write(
          eventId,
          event,
          users(event.subjectId),
          NotificationType.USER_BANNED,
          { kind: 'ban', expiresAt: event.params.expiresAt },
          { applyBanFilter: false },
        )
      case NotificationEventType.USER_UNBANNED:
        return this.write(
          eventId,
          event,
          users(event.subjectId),
          NotificationType.USER_UNBANNED,
          { kind: 'unban' },
          { applyBanFilter: false },
        )
      case NotificationEventType.GAME_SUBMISSION_REVIEWED:
        return this.notifyGameSubmitter(eventId, event)
      case NotificationEventType.RELEASE_PUBLISHED:
        return this.write(
          eventId,
          event,
          { kind: 'entitled' },
          NotificationType.FEATURE_ANNOUNCEMENT,
          { kind: 'release', versionName: event.params.versionName },
        )
      case NotificationEventType.ANNOUNCEMENT:
        return this.write(eventId, event, { kind: 'all' }, event.params.notificationType, {
          kind: 'announcement',
          title: event.params.title,
          message: event.params.message,
          actionUrl: event.params.actionUrl,
        })
    }
  }

  private write(
    eventId: string,
    event: NotificationEvent,
    audience: NotificationAudience,
    type: NotificationType,
    params: NotificationParams,
    options: DraftOptions = {},
  ): Promise<number> {
    const report = options.report
    const draft: NotificationDraft = {
      eventId,
      audience,
      type,
      groupKey: options.groupKey ?? null,
      params,
      actorId: options.actorId === undefined ? event.actorId : options.actorId,
      applyBanFilter: options.applyBanFilter ?? true,
      applyBlockFilter: options.applyBlockFilter ?? false,
      mutedListingId:
        report?.subjectType === NotificationSubjectType.LISTING ? report.snapshot.id : null,
      mutedPcListingId:
        report?.subjectType === NotificationSubjectType.PC_LISTING ? report.snapshot.id : null,
    }
    return audience.kind === 'all' || audience.kind === 'entitled'
      ? this.recipients.insertInChunks(draft, BROADCAST_CHUNK_SIZE, this.beforeBroadcastChunk)
      : this.recipients.insert(draft)
  }

  private async notifyReportAuthor(
    eventId: string,
    event: NotificationEventOf<
      | typeof NotificationEventType.LISTING_COMMENTED
      | typeof NotificationEventType.LISTING_VOTED
      | typeof NotificationEventType.LISTING_DEVELOPER_VERIFIED
    >,
  ): Promise<number> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    if (!report) return 0
    const subjectKey = `${event.subjectType}:${event.subjectId}`

    switch (event.type) {
      case NotificationEventType.LISTING_COMMENTED:
        return this.write(
          eventId,
          event,
          users(report.authorId),
          NotificationType.LISTING_COMMENT,
          { kind: 'report', report: report.snapshot, commentId: event.params.commentId },
          { report, groupKey: `listing-comment:${subjectKey}`, applyBlockFilter: true },
        )
      case NotificationEventType.LISTING_VOTED: {
        const direction = event.params.value ? 'up' : 'down'
        return this.write(
          eventId,
          event,
          users(report.authorId),
          event.params.value
            ? NotificationType.LISTING_VOTE_UP
            : NotificationType.LISTING_VOTE_DOWN,
          { kind: 'report', report: report.snapshot, commentId: null },
          { report, groupKey: `listing-vote-${direction}:${subjectKey}`, applyBlockFilter: true },
        )
      }
      case NotificationEventType.LISTING_DEVELOPER_VERIFIED:
        return this.write(
          eventId,
          event,
          users(report.authorId),
          NotificationType.LISTING_DEVELOPER_VERIFIED,
          { kind: 'report', report: report.snapshot, commentId: null },
          { report },
        )
    }
  }

  private async notifyReplyTarget(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.COMMENT_REPLIED>,
  ): Promise<number> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    if (!report) return 0
    const commentType =
      event.subjectType === NotificationSubjectType.LISTING
        ? NotificationSubjectType.COMMENT
        : NotificationSubjectType.PC_COMMENT
    const parent = await this.subjects.findComment(commentType, event.params.parentId)
    if (!parent) return 0
    return this.write(
      eventId,
      event,
      users(parent.authorId),
      NotificationType.COMMENT_REPLY,
      { kind: 'report', report: report.snapshot, commentId: event.params.commentId },
      { report, groupKey: `reply:${parent.id}`, applyBlockFilter: true },
    )
  }

  private async notifyCommentAuthor(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.COMMENT_VOTED>,
  ): Promise<number> {
    const comment = await this.subjects.findComment(event.subjectType, event.subjectId)
    if (!comment) return 0
    const report = await this.subjects.findReport(comment.reportSubjectType, comment.reportId)
    if (!report) return 0
    const direction = event.params.value ? 'up' : 'down'
    return this.write(
      eventId,
      event,
      users(comment.authorId),
      event.params.value ? NotificationType.COMMENT_UPVOTED : NotificationType.COMMENT_DOWNVOTED,
      { kind: 'report', report: report.snapshot, commentId: comment.id },
      { report, groupKey: `comment-vote-${direction}:${comment.id}`, applyBlockFilter: true },
    )
  }

  private async notifyApproval(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.LISTING_APPROVED>,
  ): Promise<number> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    if (!report) return 0
    const params: NotificationParams = { kind: 'report', report: report.snapshot, commentId: null }

    let count = await this.write(
      eventId,
      event,
      users(report.authorId),
      NotificationType.LISTING_APPROVED,
      params,
      { report },
    )
    // The report may have been rejected again before the event was processed.
    if (report.status !== ApprovalStatus.APPROVED) return count

    // New-report notices name the report author as the actor, so the author is never told about
    // their own report and people who blocked them are skipped. They are not grouped: each notice
    // is about a different report.
    const contentOptions: DraftOptions = { actorId: report.authorId, applyBlockFilter: true }
    const isHandheld = report.subjectType === NotificationSubjectType.LISTING

    count += await this.write(
      eventId,
      event,
      { kind: 'game_followers', targetId: report.gameId },
      isHandheld
        ? NotificationType.FOLLOWED_GAME_NEW_LISTING
        : NotificationType.FOLLOWED_GAME_NEW_PC_LISTING,
      params,
      contentOptions,
    )
    if (report.deviceId) {
      count += await this.write(
        eventId,
        event,
        { kind: 'device', targetId: report.deviceId },
        NotificationType.NEW_DEVICE_LISTING,
        params,
        contentOptions,
      )
    }
    if (report.socId) {
      count += await this.write(
        eventId,
        event,
        { kind: 'soc', targetId: report.socId },
        NotificationType.NEW_SOC_LISTING,
        params,
        contentOptions,
      )
    }
    return count
  }

  private async notifyRejection(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.LISTING_REJECTED>,
  ): Promise<number> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    if (!report) return 0
    return this.write(
      eventId,
      event,
      users(report.authorId),
      NotificationType.LISTING_REJECTED,
      { kind: 'reportRejected', report: report.snapshot, reason: event.params.reason },
      { report },
    )
  }

  private async notifyReporter(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.ABUSE_REPORT_RESOLVED>,
  ): Promise<number> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    if (!report) return 0
    return this.write(
      eventId,
      event,
      users(event.params.reporterId),
      NotificationType.REPORT_STATUS_CHANGED,
      { kind: 'abuseReport', report: report.snapshot, status: event.params.status },
      { report },
    )
  }

  private async notifyGameSubmitter(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.GAME_SUBMISSION_REVIEWED>,
  ): Promise<number> {
    const game = await this.subjects.findGame(event.subjectId)
    if (!game) return 0
    return this.write(
      eventId,
      event,
      users(game.submittedBy),
      NotificationType.GAME_SUBMISSION_REVIEWED,
      {
        kind: 'gameSubmission',
        gameId: game.id,
        gameTitle: game.title,
        status: event.params.status,
      },
    )
  }
}
