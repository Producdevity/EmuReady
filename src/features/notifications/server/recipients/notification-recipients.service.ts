import {
  type NotificationEvent,
  type NotificationEventOf,
} from '@/features/notifications/shared/notification-events.schemas'
import {
  type NewReportTarget,
  type NotificationParams,
} from '@/features/notifications/shared/notification-params.schemas'
import { type PrismaRepositoryClient } from '@/server/persistence/prisma.repository'
import {
  ApprovalStatus,
  NotificationEventType,
  NotificationSubjectType,
  NotificationType,
} from '@orm'
import { NotificationFanoutRepository } from './notification-fanout.repository'
import {
  type NotificationAudience,
  type NotificationDraft,
} from './notification-recipient.repository'
import {
  NotificationSubjectRepository,
  type ReportSubject,
} from './notification-subject.repository'

type DraftOptions = Partial<
  Pick<
    NotificationDraft,
    'groupKey' | 'applyBanFilter' | 'applyBlockFilter' | 'actorId' | 'skipBannedActor'
  >
> & { report?: ReportSubject }

const ENGAGEMENT_EVENT_TYPES: ReadonlySet<NotificationEventType> = new Set([
  NotificationEventType.LISTING_COMMENTED,
  NotificationEventType.COMMENT_REPLIED,
  NotificationEventType.LISTING_VOTED,
  NotificationEventType.COMMENT_VOTED,
  NotificationEventType.LISTING_DEVELOPER_VERIFIED,
])

function isFromDeletedAccount(event: NotificationEvent): boolean {
  return event.actorId === null && ENGAGEMENT_EVENT_TYPES.has(event.type)
}

// Votes, comments and replies: blocks apply in both directions and a banned actor notifies nobody.
function engagement(report: ReportSubject, groupKey: string): DraftOptions {
  return { report, groupKey, applyBlockFilter: true, skipBannedActor: true }
}

function users(...userIds: (string | null)[]): NotificationAudience {
  return { kind: 'users', userIds: userIds.filter((id): id is string => id !== null) }
}

// Resolves the notifications an event produces. Drafts come in precedence order: a recipient
// reached by an earlier draft of the same event is skipped by later ones. Drafts for explicit
// users come before drafts for query-defined audiences.
export class NotificationRecipientsService {
  private readonly subjects: NotificationSubjectRepository
  private readonly fanouts: NotificationFanoutRepository

  constructor(prisma: PrismaRepositoryClient) {
    this.subjects = new NotificationSubjectRepository(prisma)
    this.fanouts = new NotificationFanoutRepository(prisma)
  }

  async plan(eventId: string, event: NotificationEvent): Promise<NotificationDraft[]> {
    if (isFromDeletedAccount(event)) return []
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
      case NotificationEventType.LISTING_PUBLISHED:
        return this.notifyNewReport(eventId, event)
      case NotificationEventType.LISTING_REJECTED:
        return this.notifyRejection(eventId, event)
      case NotificationEventType.LISTING_DELETED:
        return this.notifyDeletion(eventId, event)
      case NotificationEventType.ABUSE_REPORT_CREATED: {
        const userFlag = event.subjectType === NotificationSubjectType.USER
        // Moderators see every abuse report, so blocks do not apply.
        return [
          this.draft(
            eventId,
            event,
            { kind: 'staff' },
            NotificationType.REPORT_CREATED,
            userFlag ? { kind: 'userFlags' } : { kind: 'abuseReports' },
            { groupKey: userFlag ? 'user-flags' : 'abuse-reports' },
          ),
        ]
      }
      case NotificationEventType.ABUSE_REPORT_RESOLVED:
        return this.notifyReporter(eventId, event)
      case NotificationEventType.USER_ROLE_CHANGED:
        return [
          this.draft(eventId, event, users(event.subjectId), NotificationType.ROLE_CHANGED, {
            kind: 'role',
            oldRole: event.params.oldRole,
            newRole: event.params.newRole,
          }),
        ]
      case NotificationEventType.USER_BANNED:
        return [
          this.draft(
            eventId,
            event,
            users(event.subjectId),
            NotificationType.USER_BANNED,
            { kind: 'ban', expiresAt: event.params.expiresAt },
            { applyBanFilter: false },
          ),
        ]
      case NotificationEventType.USER_UNBANNED:
        return [
          this.draft(
            eventId,
            event,
            users(event.subjectId),
            NotificationType.USER_UNBANNED,
            { kind: 'unban' },
            { applyBanFilter: false },
          ),
        ]
      case NotificationEventType.GAME_SUBMISSION_REVIEWED:
        return this.notifyGameSubmitter(eventId, event)
      // Broadcasts have no actor, so they also reach the admin who sent them.
      case NotificationEventType.RELEASE_PUBLISHED:
        return [
          this.draft(
            eventId,
            event,
            { kind: 'entitled' },
            NotificationType.FEATURE_ANNOUNCEMENT,
            { kind: 'release', versionName: event.params.versionName },
            { actorId: null },
          ),
        ]
      case NotificationEventType.ANNOUNCEMENT:
        return [
          this.draft(
            eventId,
            event,
            { kind: 'all' },
            event.params.notificationType,
            {
              kind: 'announcement',
              title: event.params.title,
              message: event.params.message,
              actionUrl: event.params.actionUrl,
            },
            { actorId: null },
          ),
        ]
    }
  }

  private draft(
    eventId: string,
    event: NotificationEvent,
    audience: NotificationAudience,
    type: NotificationType,
    params: NotificationParams,
    options: DraftOptions = {},
  ): NotificationDraft {
    const report = options.report
    return {
      eventId,
      audience,
      type,
      groupKey: options.groupKey ?? null,
      params,
      actorId: options.actorId === undefined ? event.actorId : options.actorId,
      applyBanFilter: options.applyBanFilter ?? true,
      applyBlockFilter: options.applyBlockFilter ?? false,
      skipBannedActor: options.skipBannedActor ?? false,
      mutedListingId:
        report?.subjectType === NotificationSubjectType.LISTING ? report.snapshot.id : null,
      mutedPcListingId:
        report?.subjectType === NotificationSubjectType.PC_LISTING ? report.snapshot.id : null,
    }
  }

  private async notifyReportAuthor(
    eventId: string,
    event: NotificationEventOf<
      | typeof NotificationEventType.LISTING_COMMENTED
      | typeof NotificationEventType.LISTING_VOTED
      | typeof NotificationEventType.LISTING_DEVELOPER_VERIFIED
    >,
  ): Promise<NotificationDraft[]> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    if (!report) return []
    const subjectKey = `${event.subjectType}:${event.subjectId}`

    switch (event.type) {
      case NotificationEventType.LISTING_COMMENTED:
        return [
          this.draft(
            eventId,
            event,
            users(report.authorId),
            NotificationType.LISTING_COMMENT,
            { kind: 'report', report: report.snapshot, commentId: event.params.commentId },
            engagement(report, `listing-comment:${subjectKey}`),
          ),
        ]
      case NotificationEventType.LISTING_VOTED: {
        const direction = event.params.value ? 'up' : 'down'
        return [
          this.draft(
            eventId,
            event,
            users(report.authorId),
            event.params.value
              ? NotificationType.LISTING_VOTE_UP
              : NotificationType.LISTING_VOTE_DOWN,
            { kind: 'report', report: report.snapshot, commentId: null },
            engagement(report, `listing-vote-${direction}:${subjectKey}`),
          ),
        ]
      }
      case NotificationEventType.LISTING_DEVELOPER_VERIFIED:
        return [
          this.draft(
            eventId,
            event,
            users(report.authorId),
            NotificationType.LISTING_DEVELOPER_VERIFIED,
            { kind: 'report', report: report.snapshot, commentId: null },
            { report },
          ),
        ]
    }
  }

  private async notifyReplyTarget(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.COMMENT_REPLIED>,
  ): Promise<NotificationDraft[]> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    if (!report) return []
    const commentType =
      event.subjectType === NotificationSubjectType.LISTING
        ? NotificationSubjectType.COMMENT
        : NotificationSubjectType.PC_COMMENT
    const parent = await this.subjects.findComment(commentType, event.params.parentId)
    if (!parent) return []
    return [
      this.draft(
        eventId,
        event,
        users(parent.authorId),
        NotificationType.COMMENT_REPLY,
        { kind: 'report', report: report.snapshot, commentId: event.params.commentId },
        engagement(report, `reply:${parent.id}`),
      ),
    ]
  }

  private async notifyCommentAuthor(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.COMMENT_VOTED>,
  ): Promise<NotificationDraft[]> {
    const comment = await this.subjects.findComment(event.subjectType, event.subjectId)
    if (!comment) return []
    const report = await this.subjects.findReport(comment.reportSubjectType, comment.reportId)
    if (!report) return []
    const direction = event.params.value ? 'up' : 'down'
    return [
      this.draft(
        eventId,
        event,
        users(comment.authorId),
        event.params.value ? NotificationType.COMMENT_UPVOTED : NotificationType.COMMENT_DOWNVOTED,
        { kind: 'report', report: report.snapshot, commentId: comment.id },
        engagement(report, `comment-vote-${direction}:${comment.id}`),
      ),
    ]
  }

  private async notifyApproval(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.LISTING_APPROVED>,
  ): Promise<NotificationDraft[]> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    if (!report) return []
    return [
      this.draft(
        eventId,
        event,
        users(report.authorId),
        NotificationType.LISTING_APPROVED,
        { kind: 'report', report: report.snapshot, commentId: null },
        { report },
      ),
    ]
  }

  private async notifyNewReport(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.LISTING_PUBLISHED>,
  ): Promise<NotificationDraft[]> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    // The report may have been rejected again before the event was processed; a later approval
    // records another event.
    if (!report || report.status !== ApprovalStatus.APPROVED) return []
    // Each approval publishes the report again, but only the first event to claim it notifies.
    if (!(await this.fanouts.claim(event.subjectType, event.subjectId, eventId))) return []

    // New-report notices are grouped per game, device or SoC and report kind, so a burst of
    // approvals reads "3 new Handheld Reports for ...". The report author is the actor: they are
    // never told about their own report, people who blocked them are skipped and a banned
    // author's report reaches nobody. Audiences run in this order and each person gets at most
    // one notice per report.
    const reportType = report.snapshot.reportType
    const drafts: NotificationDraft[] = []
    const groups: {
      audience: NotificationAudience
      type: NotificationType
      target: NewReportTarget
    }[] = [
      {
        audience: { kind: 'game_followers', targetId: report.gameId },
        type:
          reportType === 'handheld'
            ? NotificationType.FOLLOWED_GAME_NEW_LISTING
            : NotificationType.FOLLOWED_GAME_NEW_PC_LISTING,
        target: { kind: 'game', id: report.gameId, name: report.snapshot.gameTitle },
      },
    ]
    if (report.device) {
      groups.push({
        audience: { kind: 'device', targetId: report.device.id },
        type: NotificationType.NEW_DEVICE_LISTING,
        target: { kind: 'device', ...report.device },
      })
    }
    if (report.soc) {
      groups.push({
        audience: { kind: 'soc', targetId: report.soc.id },
        type: NotificationType.NEW_SOC_LISTING,
        target: { kind: 'soc', ...report.soc },
      })
    }
    for (const group of groups) {
      drafts.push(
        this.draft(
          eventId,
          event,
          group.audience,
          group.type,
          { kind: 'newReports', reportType, target: group.target },
          {
            actorId: report.authorId,
            applyBlockFilter: true,
            skipBannedActor: true,
            groupKey: `new-reports:${group.target.kind}:${group.target.id}:${reportType}`,
          },
        ),
      )
    }
    return drafts
  }

  private async notifyRejection(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.LISTING_REJECTED>,
  ): Promise<NotificationDraft[]> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    if (!report) return []
    return [
      this.draft(
        eventId,
        event,
        users(report.authorId),
        NotificationType.LISTING_REJECTED,
        { kind: 'reportRejected', report: report.snapshot, reason: event.params.reason },
        { report },
      ),
    ]
  }

  private async notifyDeletion(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.LISTING_DELETED>,
  ): Promise<NotificationDraft[]> {
    const report = await this.subjects.findDeletedReport(event.subjectType, event.subjectId)
    if (!report) return []
    return [
      this.draft(
        eventId,
        event,
        users(report.authorId),
        NotificationType.LISTING_DELETED,
        { kind: 'reportDeleted', report: report.snapshot, reason: event.params.reason },
        { report, actorId: null },
      ),
    ]
  }

  private async notifyReporter(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.ABUSE_REPORT_RESOLVED>,
  ): Promise<NotificationDraft[]> {
    const report = await this.subjects.findReport(event.subjectType, event.subjectId)
    if (!report) return []
    return [
      this.draft(
        eventId,
        event,
        users(event.params.reporterId),
        NotificationType.REPORT_STATUS_CHANGED,
        { kind: 'abuseReport', report: report.snapshot, status: event.params.status },
        { report },
      ),
    ]
  }

  private async notifyGameSubmitter(
    eventId: string,
    event: NotificationEventOf<typeof NotificationEventType.GAME_SUBMISSION_REVIEWED>,
  ): Promise<NotificationDraft[]> {
    const game = await this.subjects.findGame(event.subjectId)
    if (!game) return []
    return [
      this.draft(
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
      ),
    ]
  }
}
