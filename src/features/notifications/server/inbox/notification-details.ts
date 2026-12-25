import { REPORT_DELETION_REASON_LABELS } from '@/data/report-deletion-reasons'
import { type NotificationInboxRecord } from '@/features/notifications/server/persistence/notification-inbox.prisma'
import {
  type NotificationParams,
  notificationParamsSchema,
} from '@/features/notifications/shared/notification-params.schemas'
import { type NotificationDetails } from '@/features/notifications/shared/notifications.schemas'
import { type ListingType } from '@/schemas/common'
import { NotificationType, ReportDeletionReason } from '@orm'
import { type NotificationInboxRepository } from './notification-inbox.repository'

const COMMENT_TYPES: ReadonlySet<NotificationType> = new Set([
  NotificationType.LISTING_COMMENT,
  NotificationType.COMMENT_REPLY,
])

interface Subject {
  report: NotificationDetails['report']
  gameId: string | null
  commentId: string | null
  reason: string | null
}

const NO_SUBJECT: Subject = { report: null, gameId: null, commentId: null, reason: null }

function readSubject(record: NotificationInboxRecord): Subject {
  const parsed = notificationParamsSchema.safeParse(record.params)
  if (!parsed.success) return NO_SUBJECT
  const params = parsed.data

  switch (params.kind) {
    case 'report':
      return {
        ...NO_SUBJECT,
        report: toReport(params.report),
        commentId: COMMENT_TYPES.has(record.type) ? params.commentId : null,
      }
    case 'reportRejected':
      return { ...NO_SUBJECT, report: toReport(params.report), reason: params.reason }
    case 'reportDeleted':
      return {
        ...NO_SUBJECT,
        report: toReport(params.report),
        reason:
          params.reason === ReportDeletionReason.AUTHOR_REQUEST
            ? null
            : REPORT_DELETION_REASON_LABELS[params.reason],
      }
    case 'gameSubmission':
      return { ...NO_SUBJECT, gameId: params.gameId }
    case 'newReports':
      return { ...NO_SUBJECT, gameId: params.target.kind === 'game' ? params.target.id : null }
    default:
      return NO_SUBJECT
  }
}

function toReport(
  report: Extract<NotificationParams, { kind: 'report' }>['report'],
): NotificationDetails['report'] {
  return {
    type: report.reportType,
    id: report.id,
    gameTitle: report.gameTitle,
    hardware: report.hardware,
  }
}

/** What the inbox shows next to the text: people, covers and the newest comment. */
export async function readNotificationDetails(
  repository: NotificationInboxRepository,
  readerId: string,
  records: readonly NotificationInboxRecord[],
): Promise<NotificationDetails[]> {
  const subjects = records.map(readSubject)
  const reportIds = (type: ListingType) =>
    subjects.flatMap(({ report }) => (report?.type === type ? [report.id] : []))
  const commentIds = (type: ListingType) =>
    subjects.flatMap(({ report, commentId }) =>
      report?.type === type && commentId ? [commentId] : [],
    )

  const [handheldGames, pcGames, games, handheldComments, pcComments] = await Promise.all([
    repository.gamesOfReports('handheld', reportIds('handheld')),
    repository.gamesOfReports('pc', reportIds('pc')),
    repository.games(subjects.flatMap(({ gameId }) => gameId ?? [])),
    repository.comments('handheld', readerId, commentIds('handheld')),
    repository.comments('pc', readerId, commentIds('pc')),
  ])
  const gameById = new Map(games.map((game) => [game.id, game]))
  const gameByReport = new Map(
    [...handheldGames, ...pcGames].map((report) => [report.id, report.game]),
  )
  const commentById = new Map(
    [...handheldComments, ...pcComments].map((comment) => [comment.id, comment]),
  )

  return records.map((record, index) => {
    const { report, gameId, commentId, reason } = subjects[index] ?? NO_SUBJECT
    const game = report ? gameByReport.get(report.id) : gameId ? gameById.get(gameId) : null
    return {
      actor: record.latestActor,
      actorCount: record.actorCount,
      game: game ?? null,
      report,
      comment: (commentId && commentById.get(commentId)) || null,
      reason,
    }
  })
}
