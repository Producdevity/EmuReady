import { formatEnumLabel, formatUserRole } from '@/utils/format'
import { ApprovalStatus, NotificationType } from '@orm'
import {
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
  // Null when the last actor deleted their account.
  actorName: string | null
  actorCount: number
}

type ParamsOf<K extends NotificationParams['kind']> = Extract<NotificationParams, { kind: K }>

const FALLBACK: RenderedNotification = {
  title: 'Notification',
  message: 'You have a new notification.',
  actionUrl: null,
}

function reportLabel(report: ReportSnapshot): string {
  return report.reportType === 'pc' ? 'PC Report' : 'Handheld Report'
}

function describeSetup(report: ReportSnapshot): string {
  return `${report.gameTitle} on ${report.hardware} with ${report.emulator}`
}

function reportUrl(report: ReportSnapshot, commentId: string | null = null): string {
  const base = report.reportType === 'pc' ? `/pc-listings/${report.id}` : `/listings/${report.id}`
  return commentId ? `${base}#comment-${commentId}` : base
}

function describeActors(actorName: string | null, actorCount: number): string {
  const name = actorName ?? 'Someone'
  const others = actorCount - 1
  if (others <= 0) return name
  return `${name} and ${others} other ${others === 1 ? 'person' : 'people'}`
}

function groupedTitle(actorCount: number, single: string, many: (count: number) => string) {
  return actorCount > 1 ? many(actorCount) : single
}

function renderEngagement(
  type: NotificationType,
  params: ParamsOf<'report'>,
  actors: string,
  actorCount: number,
): RenderedNotification | null {
  const report = params.report
  const label = reportLabel(report)
  const setup = describeSetup(report)
  const url = reportUrl(report, params.commentId)

  switch (type) {
    case NotificationType.LISTING_COMMENT:
      return {
        title: groupedTitle(
          actorCount,
          `New comment on your ${label}`,
          (count) => `${count} people commented on your ${label}`,
        ),
        message: `${actors} commented on your ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.COMMENT_REPLY:
      return {
        title: groupedTitle(
          actorCount,
          'New reply to your comment',
          (count) => `${count} people replied to your comment`,
        ),
        message: `${actors} replied to your comment on the ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.LISTING_VOTE_UP:
      return {
        title: groupedTitle(
          actorCount,
          `New upvote on your ${label}`,
          (count) => `${count} people upvoted your ${label}`,
        ),
        message: `${actors} upvoted your ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.LISTING_VOTE_DOWN:
      return {
        title: groupedTitle(
          actorCount,
          `New downvote on your ${label}`,
          (count) => `${count} people downvoted your ${label}`,
        ),
        message: `${actors} downvoted your ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.COMMENT_UPVOTED:
      return {
        title: groupedTitle(
          actorCount,
          'New upvote on your comment',
          (count) => `${count} people upvoted your comment`,
        ),
        message: `${actors} upvoted your comment on the ${label} for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.COMMENT_DOWNVOTED:
      return {
        title: groupedTitle(
          actorCount,
          'New downvote on your comment',
          (count) => `${count} people downvoted your comment`,
        ),
        message: `${actors} downvoted your comment on the ${label} for ${setup}.`,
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
    case NotificationType.FOLLOWED_GAME_NEW_LISTING:
    case NotificationType.FOLLOWED_GAME_NEW_PC_LISTING:
      return {
        title: `New ${label} for a game you follow`,
        message: `A new ${label} was approved for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.NEW_DEVICE_LISTING:
      return {
        title: `New ${label} for your device`,
        message: `A new ${label} was approved for ${setup}.`,
        actionUrl: url,
      }
    case NotificationType.NEW_SOC_LISTING:
      return {
        title: `New ${label} for your SoC`,
        message: `A new ${label} was approved for ${setup}.`,
        actionUrl: url,
      }
    default:
      return null
  }
}

function formatDate(value: string): string {
  return value.slice(0, 10)
}

function renderParams(
  type: NotificationType,
  params: NotificationParams,
  actors: string,
  actorCount: number,
): RenderedNotification | null {
  switch (params.kind) {
    case 'report':
      return renderEngagement(type, params, actors, actorCount)
    case 'reportRejected': {
      const label = reportLabel(params.report)
      const reason = params.reason ? ` Reason: ${params.reason}` : ''
      return {
        title: `Your ${label} was rejected`,
        message: `Your ${label} for ${describeSetup(params.report)} was rejected.${reason}`,
        actionUrl: reportUrl(params.report),
      }
    }
    case 'abuseReport':
      return {
        title: 'Your report was reviewed',
        message: `The status of your report about the ${reportLabel(params.report)} for ${describeSetup(params.report)} changed to ${formatEnumLabel(params.status)}.`,
        actionUrl: reportUrl(params.report),
      }
    case 'role':
      return {
        title: 'Your role was updated',
        message: `Your account role changed from ${formatUserRole(params.oldRole)} to ${formatUserRole(params.newRole)}.`,
        actionUrl: '/profile',
      }
    case 'ban': {
      const until = params.expiresAt ? ` until ${formatDate(params.expiresAt)}` : ''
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
        actionUrl: '/profile?tab=downloads',
      }
    case 'announcement':
      return { title: params.title, message: params.message, actionUrl: params.actionUrl }
  }
}

export function renderNotification(input: RenderInput): RenderedNotification {
  const parsed = notificationParamsSchema.safeParse(input.params)
  if (!parsed.success) return FALLBACK
  const actors = describeActors(input.actorName, input.actorCount)
  return renderParams(input.type, parsed.data, actors, input.actorCount) ?? FALLBACK
}
