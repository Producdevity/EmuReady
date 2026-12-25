import { motion } from 'framer-motion'
import { Trash2 } from 'lucide-react'
import Link from 'next/link'
import { type NotificationItem } from '@/app/notifications/notification'
import { Button, Checkbox, LocalizedDate } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { getNotificationHref } from '@/features/notifications/shared/notification-href'
import { cn } from '@/lib/utils'
import { NotificationType } from '@orm'
import { NotificationLead } from './NotificationLead'
import { NotificationReply } from './NotificationReply'
import { NotificationText } from './NotificationText'

interface Props {
  notification: NotificationItem
  /** Null outside the select mode. */
  isSelected: boolean | null
  isLeaving: boolean
  onGone: () => void
  onSelect: () => void
  onMarkRead: () => void
  onDelete: () => void
}

export function NotificationRow(props: Props) {
  const { notification, isSelected } = props
  const { report, comment, game, actor } = notification.details
  const href = getNotificationHref(notification)
  const content = <NotificationText notification={notification} />
  const targetClassName = 'block text-left after:absolute after:inset-0'

  return (
    <motion.li
      inert={props.isLeaving}
      initial={false}
      animate={props.isLeaving ? { opacity: 0, height: 0 } : { opacity: 1, height: 'auto' }}
      onAnimationComplete={() => {
        if (props.isLeaving) props.onGone()
      }}
      transition={{ duration: 0.2, ease: [0.4, 0, 1, 1] }}
      className={cn(
        'relative first:rounded-t-[inherit] last:rounded-b-[inherit]',
        !notification.isRead && 'bg-accent/5',
        props.isLeaving && 'overflow-hidden',
        isSelected ? 'bg-accent/10' : 'has-[a]:hover:bg-accent/8',
      )}
    >
      <div className="flex items-start gap-2.5 py-3 pr-1.5 pl-1.5 desk:gap-3 desk:pr-3 desk:pl-2.5">
        {isSelected !== null ? (
          <span className="grid h-10.5 w-8 shrink-0 place-items-center">
            <Checkbox
              id={notification.id}
              aria-labelledby={`${notification.id}-text`}
              checked={isSelected}
              onChange={props.onSelect}
            />
          </span>
        ) : notification.isRead ? (
          <span className="grid h-10.5 w-8 shrink-0 place-items-center">
            <span className="size-2 rounded-full border border-dot" />
          </span>
        ) : (
          <button
            type="button"
            aria-label={`Mark "${notification.title}" as read`}
            title="Mark as read"
            onClick={props.onMarkRead}
            className="relative z-1 grid h-10.5 w-8 shrink-0 touch-area cursor-pointer place-items-center rounded-lg hover:bg-accent-soft"
          >
            <span className="size-2 rounded-full bg-accent" />
          </button>
        )}
        <NotificationLead notification={notification} />
        <div className="min-w-0 flex-1">
          {isSelected !== null ? (
            <label
              id={`${notification.id}-text`}
              htmlFor={notification.id}
              className={cn(targetClassName, 'cursor-pointer')}
            >
              {content}
            </label>
          ) : href ? (
            <Link href={href} onClick={props.onMarkRead} className={targetClassName}>
              {content}
            </Link>
          ) : (
            content
          )}
          {isSelected === null && report && comment && (
            <div className="relative mt-2 max-w-2xl">
              <NotificationReply
                report={report}
                commentId={comment.id}
                name={actor?.name ?? 'this comment'}
                onPosted={props.onMarkRead}
              />
            </div>
          )}
          {isSelected === null &&
            notification.type === NotificationType.LISTING_REJECTED &&
            report &&
            game && (
              <Button asChild variant="secondary" size="sm" className="relative mt-2">
                <Link
                  href={`${REPORT_KINDS[report.type].path}/new?gameId=${game.id}`}
                  onClick={props.onMarkRead}
                >
                  Add a corrected report
                </Link>
              </Button>
            )}
        </div>
        <span className="shrink-0 pt-0.5 text-sm text-soft tabular-nums max-desk:hidden">
          <LocalizedDate date={notification.createdAt} format="timeOfDay" />
        </span>
        {isSelected === null && (
          <Button
            variant="ghost"
            size="icon"
            icon={Trash2}
            aria-label={`Delete "${notification.title}"`}
            title="Delete"
            onClick={props.onDelete}
            className="relative -mt-1 text-soft"
          />
        )}
      </div>
    </motion.li>
  )
}
