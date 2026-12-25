'use client'

import { useState } from 'react'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

export function useNotificationActions() {
  const utils = api.useUtils()
  const markAsRead = api.notifications.markAsRead.useMutation()
  const markAllAsRead = api.notifications.markAllAsRead.useMutation()
  const deleteNotification = api.notifications.delete.useMutation()
  const [isBusy, setIsBusy] = useState(false)

  async function run(action: () => Promise<unknown>, errorTitle: string): Promise<boolean> {
    setIsBusy(true)
    try {
      await action()
      return true
    } catch (error) {
      logger.error(`[useNotificationActions]: ${errorTitle}`, error)
      toast.error(`${errorTitle}: ${getErrorMessage(error)}`)
      return false
    } finally {
      await utils.notifications.invalidate()
      setIsBusy(false)
    }
  }

  return {
    isBusy,
    markRead: (ids: readonly string[]) =>
      run(
        () => Promise.all(ids.map((notificationId) => markAsRead.mutateAsync({ notificationId }))),
        'Could not mark as read',
      ),
    markAllRead: () => run(() => markAllAsRead.mutateAsync(), 'Could not mark all as read'),
    remove: (ids: readonly string[]) =>
      run(
        () =>
          Promise.all(
            ids.map((notificationId) => deleteNotification.mutateAsync({ notificationId })),
          ),
        'Could not delete',
      ),
  }
}
