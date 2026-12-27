import { REPORT_DELETION_REASON_LABELS } from '@/data/report-deletion-reasons'
import { REPORT_KINDS, reportHref } from '@/data/report-kinds'
import { formatEnumLabel, formatUserRole } from '@/utils/format'
import { ApprovalStatus, NotificationType, ReportDeletionReason } from '@orm'
import {
  type NewReportTarget,
  notificationParamsSchema,
  type NotificationParams,
  type ReportSnapshot,
} from './notification-params.schemas'

export interface RenderedNotification {
  title: string
  message: string
  actionUrl: string | null
}

export interface RenderInput {
  type: NotificationType
  params: unknown
  // The most recent actor who still has an account; null when none is left.
  actorName: string | null
  actorCount: number
  eventCount: number
}

type ParamsOf<K extends NotificationParams['kind']> = Extract<NotificationParams, { kind: K }>

const FALLBACK: RenderedNotification = {
  title: 'Notification',
  message: 'You have a new notification.',
  actionUrl: null,
}

function reportTypeLabel(reportType: ReportSnapshot['reportType']): string {
  return REPORT_KINDS[reportType].label
}

function reportLabel(report: ReportSnapshot): string {
  return reportTypeLabel(report.reportType)
}

function describeSetup(report: ReportSnapshot): string {
  return `${report.gameTitle} on ${report.hardware} with ${report.emulator}`
}

function reportUrl(report: ReportSnapshot, commentId: string | null = null): string {
  const base = reportHref(report.reportType, report.id)
  return commentId ? `${base}#comment-${commentId}` : base
}

function describeActors(actorName: string | null, actorCount: number): string {
  const name = actorName ?? 'Someone'
  const others = actorCount - 1
  if (others <= 0) return name
  return `${name} and ${others} other ${others === 1 ? 'person' : 'people'}`
}

interface EngagementCounts {
  actorCount: number
  eventCount: number
}

interface EngagementTitles {
  single: string
  byActors: (count: number) => string
  byEvents: (count: number) => string
}

function isRepeatedByOneActor(counts: EngagementCounts): boolean {
  return counts.actorCount <= 1 && counts.eventCount > 1
}

function engagementTitle(counts: EngagementCounts, titles: EngagementTitles): string {
  if (counts.actorCount > 1) return titles.byActors(counts.actorCount)
  if (counts.eventCount > 1) return titles.byEvents(counts.eventCount)
  return titles.single
}

function renderEngagement(
  type: NotificationType,
  params: ParamsOf<'report'>,
  actors: string,
  counts: EngagementCounts,
): RenderedNotification | null {
  const report = params.report
  const label = reportLabel(report)
  const setup = describeSetup(report)
  const url = reportUrl(report, params.commentId)
  const repeated = isRepeatedByOneActor(counts)
  const times = counts.eventCount

  switch (type) {
    case NotificationType.LISTING_COMMENT:
      return {
        title: engagementTitle(counts, {
          single: `New comment on your ${label}`,
          byActors: (count) => `${count} people commented on your ${label}`,
          byEvents: (count) => `${count} new comments on your ${label}`,
        }),
        message: repeated
          ? `${actors} left ${times} comments on your ${label} for ${setup}.`
          : `${actors} commented on your ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.COMMENT_REPLY:
      return {
        title: engagementTitle(counts, {
          single: 'New reply to your comment',
          byActors: (count) => `${count} people replied to your comment`,
          byEvents: (count) => `${count} new replies to your comment`,
        }),
        message: repeated
          ? `${actors} left ${times} replies to your comment on the ${label} for ${setup}.`
          : `${actors} replied to your comment on the ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.LISTING_VOTE_UP:
      return {
        title: engagementTitle(counts, {
          single: `New upvote on your ${label}`,
          byActors: (count) => `${count} people upvoted your ${label}`,
          byEvents: (count) => `${count} new upvotes on your ${label}`,
        }),
        message: repeated
          ? `${actors} upvoted your ${label} for ${setup} ${times} times.`
          : `${actors} upvoted your ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.LISTING_VOTE_DOWN:
      return {
        title: engagementTitle(counts, {
          single: `New downvote on your ${label}`,
          byActors: (count) => `${count} people downvoted your ${label}`,
          byEvents: (count) => `${count} new downvotes on your ${label}`,
        }),
        message: repeated
          ? `${actors} downvoted your ${label} for ${setup} ${times} times.`
          : `${actors} downvoted your ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.COMMENT_UPVOTED:
      return {
        title: engagementTitle(counts, {
          single: 'New upvote on your comment',
          byActors: (count) => `${count} people upvoted your comment`,
          byEvents: (count) => `${count} new upvotes on your comment`,
        }),
        message: repeated
          ? `${actors} upvoted your comment on the ${label} for ${setup} ${times} times.`
          : `${actors} upvoted your comment on the ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.COMMENT_DOWNVOTED:
      return {
        title: engagementTitle(counts, {
          single: 'New downvote on your comment',
          byActors: (count) => `${count} people downvoted your comment`,
          byEvents: (count) => `${count} new downvotes on your comment`,
        }),
        message: repeated
          ? `${actors} downvoted your comment on the ${label} for ${setup} ${times} times.`
          : `${actors} downvoted your comment on the ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.LISTING_APPROVED:
      return {
        title: `Your ${label} was approved`,
        message: `Your ${label} for ${setup} was approved.`,
        actionUrl: url,
      }
    case NotificationType.LISTING_DEVELOPER_VERIFIED:
      return {
        title: `Your ${label} was verified by a developer`,
        message: `${actors} verified your ${label} for ${setup}.`,
        actionUrl: url,
      }
    default:
      return null
  }
}

const BAN_EXPIRY_FORMAT = new Intl.DateTimeFormat('en-US', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
})

// Rendered on the server without the reader's time zone, so the time is given in UTC.
function formatBanExpiry(value: string): string {
  return `${BAN_EXPIRY_FORMAT.format(new Date(value))} UTC`
}

function newReportsUrl(target: NewReportTarget): string {
  switch (target.kind) {
    case 'game':
      return `/games/${target.id}`
    case 'device':
      return `/listings?deviceIds=${encodeURIComponent(target.id)}`
    case 'soc':
      return `/listings?socIds=${encodeURIComponent(target.id)}`
  }
}

function newReportsReason(target: NewReportTarget): string {
  switch (target.kind) {
    case 'game':
      return 'a game you follow'
    case 'device':
      return 'a device you own'
    case 'soc':
      return 'a SoC in a device you own'
  }
}

function renderNewReports(params: ParamsOf<'newReports'>, eventCount: number) {
  const label = reportTypeLabel(params.reportType)
  const name = params.target.name
  const reason = newReportsReason(params.target)
  return {
    title: eventCount > 1 ? `${eventCount} new ${label}s for ${name}` : `New ${label} for ${name}`,
    message:
      eventCount > 1
        ? `${eventCount} new ${label}s were approved for ${name}, ${reason}.`
        : `A new ${label} was approved for ${name}, ${reason}.`,
    actionUrl: newReportsUrl(params.target),
  }
}

function renderParams(
  type: NotificationType,
  params: NotificationParams,
  actors: string,
  input: RenderInput,
): RenderedNotification | null {
  switch (params.kind) {
    case 'report':
      return renderEngagement(type, params, actors, input)
    case 'newReports':
      return renderNewReports(params, input.eventCount)
    case 'userFlags':
      return {
        title: input.eventCount > 1 ? `${input.eventCount} new user flags` : 'New user flag',
        message:
          input.eventCount > 1
            ? 'Users were flagged for review.'
            : 'A user was flagged for review.',
        actionUrl: '/admin/reports?type=users',
      }
    case 'abuseReports':
      return {
        title: input.eventCount > 1 ? `${input.eventCount} new abuse reports` : 'New abuse report',
        message:
          input.eventCount > 1
            ? `${input.eventCount} new abuse reports are waiting for review.`
            : 'A new abuse report is waiting for review.',
        actionUrl: '/admin/reports',
      }
    case 'reportRejected': {
      const label = reportLabel(params.report)
      const reason = params.reason ? ` Reason: ${params.reason}` : ''
      return {
        title: `Your ${label} was rejected`,
        message: `Your ${label} for ${describeSetup(params.report)} was rejected.${reason}`,
        actionUrl: reportUrl(params.report),
      }
    }
    case 'reportDeleted': {
      const label = reportLabel(params.report)
      const reason =
        params.reason === ReportDeletionReason.AUTHOR_REQUEST
          ? 'at your request'
          : `by a moderator. Reason: ${REPORT_DELETION_REASON_LABELS[params.reason]}`
      return {
        title: `Your ${label} was deleted`,
        message: `Your ${label} for ${describeSetup(params.report)} was deleted ${reason}.`,
        actionUrl: reportUrl(params.report),
      }
    }
    case 'abuseReport':
      return {
        title: 'Your abuse report was reviewed',
        message: `Your abuse report about ${describeSetup(params.report)} was marked ${formatEnumLabel(params.status).toLowerCase()}.`,
        actionUrl: reportUrl(params.report),
      }
    case 'role':
      return {
        title: 'Your role was updated',
        message: `Your account role changed from ${formatUserRole(params.oldRole)} to ${formatUserRole(params.newRole)}.`,
        actionUrl: '/profile',
      }
    case 'ban': {
      const until = params.expiresAt ? ` until ${formatBanExpiry(params.expiresAt)}` : ''
      return {
        title: 'Your account has been banned',
        message: `Your account has been banned${until}. See the terms of service for the rules.`,
        actionUrl: '/terms',
      }
    }
    case 'unban':
      return {
        title: 'Your account ban has been lifted',
        message: 'Your account access has been restored.',
        actionUrl: '/profile',
      }
    case 'gameSubmission':
      return params.status === ApprovalStatus.APPROVED
        ? {
            title: 'Your game submission was approved',
            message: `${params.gameTitle} was approved and added to the game library.`,
            actionUrl: `/games/${params.gameId}`,
          }
        : {
            title: 'Your game submission was rejected',
            message: `${params.gameTitle} was not added to the game library.`,
            actionUrl: null,
          }
    case 'release':
      return {
        title: `New Stable Release Available: v${params.versionName}`,
        message: `A new stable version (v${params.versionName}) is now available for download.`,
        actionUrl: '/downloads',
      }
    case 'announcement':
      return { title: params.title, message: params.message, actionUrl: params.actionUrl }
  }
}

export function renderNotification(input: RenderInput): RenderedNotification {
  const parsed = notificationParamsSchema.safeParse(input.params)
  if (!parsed.success) return FALLBACK
  const actors = describeActors(input.actorName, input.actorCount)
  return renderParams(input.type, parsed.data, actors, input) ?? FALLBACK
}
