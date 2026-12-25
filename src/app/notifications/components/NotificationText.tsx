import { type NotificationItem } from '@/app/notifications/notification'
import { LocalizedDate } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { NotificationType } from '@orm'

interface Props {
  notification: NotificationItem
}

function describeComment(
  type: NotificationType,
  report: NonNullable<NotificationItem['details']['report']>,
  actorCount: number,
) {
  const others = actorCount - 1
  const action =
    type === NotificationType.COMMENT_REPLY
      ? 'replied to your comment'
      : `commented on your ${REPORT_KINDS[report.type].label}`
  return others > 0 ? `and ${others} ${others === 1 ? 'other' : 'others'} ${action}` : action
}

export function NotificationText(props: Props) {
  const { notification } = props
  const { actor, actorCount, report, comment, reason } = notification.details
  const detail = report ? `${report.gameTitle}, ${report.hardware}` : notification.message

  return (
    <>
      <span className="block font-semibold wrap-anywhere">
        {comment && report ? (
          <>
            <span>{actor?.name ?? 'Someone'}</span>{' '}
            <span className="font-normal">
              {describeComment(notification.type, report, actorCount)}
            </span>
          </>
        ) : (
          notification.title
        )}
      </span>
      {detail && <span className="block text-sm wrap-anywhere text-soft">{detail}</span>}
      <span className="block text-sm text-soft desk:hidden">
        <LocalizedDate date={notification.createdAt} format="timeOfDay" />
      </span>
      {comment && <span className="mt-0.5 line-clamp-3 wrap-anywhere">{comment.content}</span>}
      {reason && <span className="mt-0.5 block wrap-anywhere text-danger">{reason}</span>}
    </>
  )
}
