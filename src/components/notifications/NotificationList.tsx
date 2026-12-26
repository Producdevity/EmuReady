'use client'

import { Check, Trash2 } from 'lucide-react'
import { Badge, Button, LoadingSpinner, LocalizedDate } from '@/components/ui'
import { type RouterOutput } from '@/types/trpc'

type Notification = RouterOutput['notifications']['get']['notifications'][number]

interface Props {
  notifications: Notification[]
  isBusy: boolean
  isPending: boolean
  error: { message: string } | null
  onNotificationClick: (notification: Notification) => void
  onMarkAsRead: (notificationId: string) => void
  onDelete: (notificationId: string) => void
}

function NotificationList(props: Props) {
  if (props.isPending) return <LoadingSpinner />

  if (props.error) {
    return (
      <p role="alert" className="px-5 pb-6 text-danger">
        The notifications could not be loaded
      </p>
    )
  }

  if (props.notifications.length === 0) {
    return (
      <p data-testid="notification-empty-state" className="px-5 pb-6 text-soft">
        No notifications yet
      </p>
    )
  }

  return (
    <ul className="inset-lines min-h-0 overflow-y-auto [--line-inset:1.25rem]">
      {props.notifications.map((notification) => (
        <li
          key={notification.id}
          data-testid="notification-item"
          className="flex items-start gap-1 pr-3 hover:bg-accent/5"
        >
          <button
            type="button"
            onClick={() => props.onNotificationClick(notification)}
            className="min-w-0 flex-1 cursor-pointer py-3.5 pl-5 text-left focus-visible:-outline-offset-3"
          >
            <span className="flex items-center gap-2 font-semibold">
              {!notification.isRead && (
                <span className="size-2 shrink-0 rounded-full bg-accent">
                  <span className="sr-only">Unread</span>
                </span>
              )}
              <span className="truncate">{notification.title}</span>
            </span>
            <span className="line-clamp-2 text-sm text-soft">{notification.message}</span>
            <span className="mt-1.5 flex items-center gap-2 text-sm text-soft">
              <LocalizedDate date={notification.createdAt} format="date" />
              <Badge size="sm">{notification.category}</Badge>
            </span>
          </button>
          {!notification.isRead && (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Mark as read"
              disabled={props.isBusy}
              onClick={() => props.onMarkAsRead(notification.id)}
              className="mt-2"
            >
              <Check aria-hidden />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete notification"
            disabled={props.isBusy}
            onClick={() => props.onDelete(notification.id)}
            className="mt-2"
          >
            <Trash2 aria-hidden />
          </Button>
        </li>
      ))}
    </ul>
  )
}

export default NotificationList
