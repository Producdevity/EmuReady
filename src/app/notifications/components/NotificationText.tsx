import { type NotificationItem } from '@/app/notifications/notification'
import { LocalizedDate } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { NotificationType } from '@orm'

interface Props {
  notification: NotificationItem
}

function describeAction(notification: NotificationItem) {
  const { report, comment, actor } = notification.details
  if (!report) return null
  const label = REPORT_KINDS[report.type].label

  if (comment) {
    return notification.type === NotificationType.COMMENT_REPLY
      ? 'replied to your comment'
      : `commented on your ${label}`
  }
  if (!actor) return null

  switch (notification.type) {
    case NotificationType.LISTING_VOTE_UP:
      return `found your ${label} helpful`
    case NotificationType.LISTING_VOTE_DOWN:
      return `did not find your ${label} helpful`
    case NotificationType.COMMENT_UPVOTED:
      return 'upvoted your comment'
    case NotificationType.COMMENT_DOWNVOTED:
      return 'downvoted your comment'
    case NotificationType.LISTING_DEVELOPER_VERIFIED:
      return `verified your ${label}`
    default:
      return null
  }
}

function describeOthers(count: number) {
  return count > 0 ? `and ${count} ${count === 1 ? 'other' : 'others'} ` : ''
}

export function NotificationText(props: Props) {
  const { notification } = props
  const { actor, actorCount, report, comment, reason } = notification.details
  const action = describeAction(notification)
  const detail = report ? `${report.gameTitle}, ${report.hardware}` : notification.message

  return (
    <>
      <span className="block font-semibold wrap-anywhere">
        {action ? (
          <>
            <span>{actor?.name ?? 'Someone'}</span>{' '}
            <span className="font-normal">{`${describeOthers(actorCount - 1)}${action}`}</span>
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
