import { Check, Trash2 } from 'lucide-react'
import Link from 'next/link'
import { type NotificationItem } from '@/app/notifications/notification'
import { ActionMenu, ActionMenuItem, Checkbox, LocalizedDate } from '@/components/ui'
import { getNotificationHref } from '@/features/notifications/shared/notification-href'
import { cn } from '@/lib/utils'
import { NotificationIcon } from './NotificationIcon'

interface Props {
  notification: NotificationItem
  /** Null outside the select mode. */
  isSelected: boolean | null
  isBusy: boolean
  onSelect: () => void
  onMarkRead: () => void
  onDelete: () => void
}

export function NotificationRow(props: Props) {
  const { notification, isSelected } = props
  const href = getNotificationHref(notification)

  const content = (
    <>
      <span className="block font-semibold wrap-anywhere">{notification.title}</span>
      <span className="block text-sm wrap-anywhere text-soft">{notification.message}</span>
    </>
  )
  const targetClassName = 'min-w-0 flex-1 text-left after:absolute after:inset-0'

  function markReadOnce() {
    if (!notification.isRead) props.onMarkRead()
  }

  return (
    <li
      className={cn(
        'relative flex min-h-16 items-center gap-3 py-3 pr-2 pl-4 first:rounded-t-[inherit] last:rounded-b-[inherit] hover:bg-accent/5 desk:gap-3.5 desk:pr-3 desk:pl-5',
        isSelected && 'bg-accent/10 text-accent hover:bg-accent/10',
        isSelected !== null && 'pr-4 desk:pr-5',
      )}
    >
      {isSelected === null ? (
        <span className={cn('size-2 shrink-0 rounded-full', !notification.isRead && 'bg-accent')}>
          {!notification.isRead && <span className="sr-only">Unread</span>}
        </span>
      ) : (
        <Checkbox
          id={notification.id}
          aria-labelledby={`${notification.id}-text`}
          checked={isSelected}
          onChange={props.onSelect}
        />
      )}
      <NotificationIcon type={notification.type} category={notification.category} />
      {isSelected !== null ? (
        <label
          id={`${notification.id}-text`}
          htmlFor={notification.id}
          className={cn(targetClassName, 'cursor-pointer')}
        >
          {content}
        </label>
      ) : href ? (
        <Link href={href} onClick={markReadOnce} className={targetClassName}>
          {content}
        </Link>
      ) : notification.isRead ? (
        <div className="min-w-0 flex-1">{content}</div>
      ) : (
        <button
          type="button"
          onClick={markReadOnce}
          className={cn(targetClassName, 'cursor-pointer')}
        >
          {content}
        </button>
      )}
      <span className="shrink-0 text-sm text-soft tabular-nums">
        <LocalizedDate date={notification.createdAt} format="timeOfDay" />
      </span>
      {isSelected === null && (
        <ActionMenu
          label={`Actions for "${notification.title}"`}
          variant="ghost"
          size="icon"
          className="relative text-soft"
        >
          {!notification.isRead && (
            <ActionMenuItem
              icon={Check}
              label="Mark as read"
              disabled={props.isBusy}
              onSelect={props.onMarkRead}
            />
          )}
          <ActionMenuItem
            icon={Trash2}
            label="Delete"
            isDanger
            disabled={props.isBusy}
            onSelect={props.onDelete}
          />
        </ActionMenu>
      )}
    </li>
  )
}
