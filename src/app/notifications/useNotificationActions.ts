'use client'

import { useState } from 'react'
import { useUndoableAction } from '@/hooks/useUndoableAction'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import { SENT_WHEN_PAGE_CLOSES } from '@/lib/request-context'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { formatCountLabel } from '@/utils/text'
import { type NotificationItem } from './notification'

const NONE: ReadonlySet<string> = new Set()

function without(ids: ReadonlySet<string>, removed: readonly string[]) {
  return new Set([...ids].filter((id) => !removed.includes(id)))
}

/** Reading and deleting show at once. The server hears of a deletion when it can no longer be undone. */
export function useNotificationActions() {
  const utils = api.useUtils()
  const runUndoable = useUndoableAction()
  const markAsRead = api.notifications.markAsRead.useMutation()
  const markAllAsRead = api.notifications.markAllAsRead.useMutation()
  const deleteNotification = api.notifications.delete.useMutation()
  const [readIds, setReadIds] = useState(NONE)
  const [removedIds, setRemovedIds] = useState(NONE)
  /** Removed rows that have finished leaving the list. */
  const [goneIds, setGoneIds] = useState(NONE)
  const [isAllRead, setIsAllRead] = useState(false)

  async function send(action: () => Promise<unknown>, errorTitle: string) {
    try {
      await action()
    } catch (error) {
      logger.error(`[useNotificationActions]: ${errorTitle}`, error)
      toast.error(`${errorTitle}: ${getErrorMessage(error)}`)
    }
    await utils.notifications.invalidate()
  }

  /** Returns a function that puts the old numbers back. */
  function lowerCounts(items: readonly NotificationItem[], isDeleted: boolean) {
    const stats = utils.notifications.getNotificationStats.getData()
    const unreadCount = utils.notifications.getUnreadCount.getData()
    const readCount = items.filter((item) => !item.isRead).length

    if (stats) {
      const byCategory = { ...stats.byCategory }
      if (isDeleted) {
        for (const item of items) byCategory[item.category] = (byCategory[item.category] ?? 1) - 1
      }
      utils.notifications.getNotificationStats.setData(undefined, {
        total: isDeleted ? stats.total - items.length : stats.total,
        unread: Math.max(0, stats.unread - readCount),
        byCategory,
      })
    }
    if (unreadCount !== undefined) {
      utils.notifications.getUnreadCount.setData(undefined, Math.max(0, unreadCount - readCount))
    }

    return () => {
      utils.notifications.getNotificationStats.setData(undefined, stats)
      utils.notifications.getUnreadCount.setData(undefined, unreadCount)
    }
  }

  async function markRead(items: readonly NotificationItem[]) {
    const unread = items.filter((item) => !item.isRead)
    if (unread.length === 0) return
    const ids = unread.map((item) => item.id)
    setReadIds((current) => new Set([...current, ...ids]))
    lowerCounts(unread, false)
    await send(
      () => Promise.all(ids.map((notificationId) => markAsRead.mutateAsync({ notificationId }))),
      'Could not mark as read',
    )
    setReadIds((current) => without(current, ids))
  }

  function markAllRead() {
    const stats = utils.notifications.getNotificationStats.getData()
    const unreadCount = utils.notifications.getUnreadCount.getData()
    setIsAllRead(true)
    if (stats) {
      utils.notifications.getNotificationStats.setData(undefined, { ...stats, unread: 0 })
    }
    utils.notifications.getUnreadCount.setData(undefined, 0)

    runUndoable({
      message: 'All notifications marked as read',
      send: async () => {
        await send(() => markAllAsRead.mutateAsync(), 'Could not mark all as read')
        setIsAllRead(false)
      },
      sendOnLeave: () =>
        void utils.client.notifications.markAllAsRead.mutate(undefined, SENT_WHEN_PAGE_CLOSES),
      undo: () => {
        setIsAllRead(false)
        utils.notifications.getNotificationStats.setData(undefined, stats)
        utils.notifications.getUnreadCount.setData(undefined, unreadCount)
      },
    })
  }

  function remove(items: readonly NotificationItem[], onUndo?: () => void) {
    const ids = items.map((item) => item.id)
    setRemovedIds((current) => new Set([...current, ...ids]))
    setGoneIds((current) => without(current, ids))
    const restoreCounts = lowerCounts(items, true)
    const bringBack = () => setRemovedIds((current) => without(current, ids))

    runUndoable({
      message:
        ids.length === 1
          ? 'Notification deleted'
          : `${formatCountLabel('notification', ids.length)} deleted`,
      send: async () => {
        await send(
          () =>
            Promise.all(
              ids.map((notificationId) => deleteNotification.mutateAsync({ notificationId })),
            ),
          'Could not delete',
        )
        bringBack()
      },
      sendOnLeave: () => {
        for (const notificationId of ids) {
          void utils.client.notifications.delete.mutate({ notificationId }, SENT_WHEN_PAGE_CLOSES)
        }
      },
      undo: () => {
        bringBack()
        restoreCounts()
        onUndo?.()
      },
    })
  }

  return {
    markRead,
    markAllRead,
    remove,
    isRemoved: (id: string) => removedIds.has(id),
    isGone: (id: string) => removedIds.has(id) && goneIds.has(id),
    markGone: (id: string) => setGoneIds((current) => new Set([...current, id])),
    withReadState: (item: NotificationItem): NotificationItem =>
      item.isRead || !(isAllRead || readIds.has(item.id)) ? item : { ...item, isRead: true },
  }
}
