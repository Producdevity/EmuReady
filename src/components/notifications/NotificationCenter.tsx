'use client'

import { useUser } from '@clerk/nextjs'
import { Bell, X } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Button, Popover, PopoverClose, PopoverContent, PopoverTrigger } from '@/components/ui'
import { CACHE_DURATIONS, POLLING_INTERVALS } from '@/data/constants'
import { LegacyNotificationMetadataSchema } from '@/features/notifications/shared/notifications.schemas'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import NotificationList from './NotificationList'

type Notification = RouterOutput['notifications']['get']['notifications'][number]

function getNotificationHref(notification: Notification) {
  if (notification.actionUrl) return notification.actionUrl

  const metadata = LegacyNotificationMetadataSchema.parse(notification.metadata)
  if (metadata.listingId !== undefined) return `/listings/${metadata.listingId}`
  if (metadata.gameId !== undefined) return `/games/${metadata.gameId}`
  if (metadata.userId !== undefined) return `/users/${metadata.userId}`
  return '/notifications'
}

function NotificationCenter() {
  const { user } = useUser()
  const utils = api.useUtils()
  const router = useRouter()
  const [isOpen, setIsOpen] = useState(false)

  const notificationsQuery = api.notifications.get.useQuery(
    { limit: 10 },
    {
      enabled: !!user && isOpen,
      refetchOnWindowFocus: isOpen,
      refetchInterval: isOpen ? POLLING_INTERVALS.SHORT : false,
      staleTime: CACHE_DURATIONS.VERY_SHORT,
    },
  )
  const unreadCountQuery = api.notifications.getUnreadCount.useQuery(undefined, {
    enabled: !!user,
    staleTime: CACHE_DURATIONS.SHORT,
    refetchOnWindowFocus: true,
    refetchInterval: isOpen ? false : POLLING_INTERVALS.EXTRA_LONG,
    refetchIntervalInBackground: false,
  })

  const invalidateNotifications = async () => {
    await utils.notifications.get.invalidate()
    await utils.notifications.getUnreadCount.invalidate()
  }

  const markAsRead = api.notifications.markAsRead.useMutation({
    onSuccess: () => {
      void invalidateNotifications()
      toast.success('Notification marked as read')
    },
    onError: (error) => {
      toast.error(`Failed to mark as read: ${getErrorMessage(error)}`)
    },
  })
  const markAllAsRead = api.notifications.markAllAsRead.useMutation({
    onSuccess: () => {
      void invalidateNotifications()
      toast.success('All notifications marked as read')
    },
    onError: (error) => {
      toast.error(`Failed to mark all as read: ${getErrorMessage(error)}`)
    },
  })
  const deleteNotification = api.notifications.delete.useMutation({
    onSuccess: () => {
      void invalidateNotifications()
      toast.success('Notification deleted')
    },
    onError: (error) => {
      toast.error(`Failed to delete notification: ${getErrorMessage(error)}`)
    },
  })

  if (!user) return null

  const isBusy = markAsRead.isPending || markAllAsRead.isPending || deleteNotification.isPending
  const unreadCount = unreadCountQuery.data ?? 0
  const notifications = notificationsQuery.data?.notifications ?? []

  function handleOpenChange(nextIsOpen: boolean) {
    setIsOpen(nextIsOpen)
    if (nextIsOpen) void utils.notifications.getUnreadCount.invalidate()
  }

  function handleNotificationClick(notification: Notification) {
    if (!notification.isRead) markAsRead.mutate({ notificationId: notification.id })
    setIsOpen(false)
    router.push(getNotificationHref(notification))
  }

  return (
    <Popover open={isOpen} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          size="icon"
          aria-label={
            unreadCount > 0 ? `Open notifications (${unreadCount} unread)` : 'Open notifications'
          }
          className="relative"
        >
          <Bell aria-hidden />
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -right-1.5 min-w-5.5 rounded-full bg-fill px-1.5 text-center text-xs leading-5.5 text-on-fill tabular-nums">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        collisionPadding={16}
        aria-labelledby="notifications-title"
        className="flex max-h-[min(36rem,var(--radix-popover-content-available-height))] w-[min(26rem,calc(100vw-2rem))] flex-col rounded-card p-0"
      >
        <div className="flex items-center gap-2 p-3 pl-5">
          <h2 id="notifications-title" className="mr-auto text-lg font-bold">
            Notifications
          </h2>
          {unreadCount > 0 && (
            <Button
              variant="link"
              size="sm"
              disabled={isBusy}
              onClick={() => markAllAsRead.mutate()}
            >
              Mark all read
            </Button>
          )}
          <PopoverClose asChild>
            <Button variant="ghost" size="icon" aria-label="Close notifications">
              <X aria-hidden />
            </Button>
          </PopoverClose>
        </div>
        <NotificationList
          notifications={notifications}
          isBusy={isBusy}
          isPending={notificationsQuery.isPending}
          error={notificationsQuery.error}
          onNotificationClick={handleNotificationClick}
          onMarkAsRead={(notificationId) => markAsRead.mutate({ notificationId })}
          onDelete={(notificationId) => deleteNotification.mutate({ notificationId })}
        />
        {notifications.length > 0 && (
          <Button asChild variant="ghost" className="m-3 text-accent">
            <Link href="/notifications" onClick={() => setIsOpen(false)}>
              View all notifications
            </Link>
          </Button>
        )}
      </PopoverContent>
    </Popover>
  )
}

export default NotificationCenter
