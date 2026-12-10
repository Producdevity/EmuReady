'use client'

import { SignInButton, useUser } from '@clerk/nextjs'
import { motion } from 'framer-motion'
import { Bell, Filter, Trash2, Check, Settings, Search } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Checkbox, Input, LocalizedDate, Pagination, Select } from '@/components/ui'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import { cn } from '@/lib/utils'
import getErrorMessage from '@/utils/getErrorMessage'
import { NotificationCategory } from '@orm'

const CATEGORIES = [
  { value: 'all', label: 'All', color: 'bg-gray-500' },
  {
    value: NotificationCategory.ENGAGEMENT,
    label: 'Engagement',
    color: 'bg-blue-500',
  },
  {
    value: NotificationCategory.CONTENT,
    label: 'Content',
    color: 'bg-green-500',
  },
  {
    value: NotificationCategory.SYSTEM,
    label: 'System',
    color: 'bg-yellow-500',
  },
  {
    value: NotificationCategory.MODERATION,
    label: 'Moderation',
    color: 'bg-red-500',
  },
  {
    value: NotificationCategory.SOCIAL,
    label: 'Social',
    color: 'bg-purple-500',
  },
] as const

type Category = (typeof CATEGORIES)[number]['value']

function NotificationsLoading() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex items-center justify-center py-12">
        <div className="text-center">
          <Bell className="w-12 h-12 text-gray-400 mx-auto mb-4 animate-pulse" />
          <p className="text-gray-600 dark:text-gray-400">Loading notifications...</p>
        </div>
      </div>
    </div>
  )
}

function SignInRequired() {
  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <div className="flex items-center justify-center py-16">
        <div className="text-center max-w-md">
          <Bell className="w-12 h-12 text-gray-400 mx-auto mb-4" />
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Notifications</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-2 mb-6">
            Sign in to view and manage your notifications.
          </p>
          <SignInButton mode="modal">
            <button
              type="button"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              Sign in
            </button>
          </SignInButton>
        </div>
      </div>
    </div>
  )
}

function NotificationsPage() {
  const router = useRouter()
  const { isLoaded, isSignedIn } = useUser()
  const isAuthenticated = isSignedIn === true
  const [selectedCategory, setSelectedCategory] = useState<Category>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [page, setPage] = useState(1)
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set())

  const limit = 20

  const utils = api.useUtils()

  const notificationsQuery = api.notifications.get.useQuery(
    {
      limit,
      page,
      category: selectedCategory === 'all' ? undefined : selectedCategory,
    },
    { enabled: isAuthenticated },
  )

  const statsQuery = api.notifications.getNotificationStats.useQuery(undefined, {
    enabled: isAuthenticated,
  })

  // Mutations
  const markAsReadMutation = api.notifications.markAsRead.useMutation({
    onSuccess: async () => {
      await invalidateQueries()
      setSelectedIds(new Set())
    },
    onError: (error) => {
      logger.error('[NotificationsPage]: Failed to mark as read', error)
      toast.error(`Failed to mark as read: ${getErrorMessage(error)}`)
    },
  })

  const markAllAsReadMutation = api.notifications.markAllAsRead.useMutation({
    onSuccess: async () => {
      await invalidateQueries()
      setSelectedIds(new Set())
      toast.success('All notifications marked as read')
    },
    onError: (error) => {
      logger.error('[NotificationsPage]: Failed to mark all as read', error)
      toast.error(`Failed to mark all as read: ${getErrorMessage(error)}`)
    },
  })

  const deleteMutation = api.notifications.delete.useMutation({
    onSuccess: async () => {
      await invalidateQueries()
      setSelectedIds(new Set())
      toast.success('Notifications deleted')
    },
    onError: (error) => {
      logger.error('[NotificationsPage]: Failed to delete notification', error)
      toast.error(`Failed to delete notifications: ${getErrorMessage(error)}`)
    },
  })

  const invalidateQueries = async () => {
    await utils.notifications.get.invalidate()
    await utils.notifications.getNotificationStats.invalidate()
    await utils.notifications.getUnreadCount.invalidate()
  }

  const handleMarkAsRead = async (notificationId: string) => {
    await markAsReadMutation.mutateAsync({ notificationId })
  }

  const handleMarkSelectedAsRead = async () => {
    if (selectedNotifications.length === 0) return

    for (const { id } of selectedNotifications) {
      await markAsReadMutation.mutateAsync({ notificationId: id })
    }
  }

  const handleDeleteSelected = async () => {
    if (selectedNotifications.length === 0) return

    for (const { id } of selectedNotifications) {
      await deleteMutation.mutateAsync({ notificationId: id })
    }
  }

  const handleSelectAll = () => {
    const isEverythingSelected = selectedNotifications.length === filteredNotifications.length
    setSelectedIds(
      new Set(isEverythingSelected ? [] : filteredNotifications.map((item) => item.id)),
    )
  }

  const handleSelectNotification = (notificationId: string) => {
    const newSelected = new Set(selectedIds)
    if (newSelected.has(notificationId)) {
      newSelected.delete(notificationId)
    } else {
      newSelected.add(notificationId)
    }
    setSelectedIds(newSelected)
  }

  const handleNotificationClick = (notification: {
    id: string
    isRead: boolean
    actionUrl?: string | null
  }) => {
    if (!notification.isRead) {
      handleMarkAsRead(notification.id).catch(console.error)
    }

    if (notification.actionUrl) router.push(notification.actionUrl)
  }

  const notifications = notificationsQuery.data?.notifications || []
  const pagination = notificationsQuery.data?.pagination
  const stats = statsQuery.data

  const filteredNotifications = notifications.filter(
    (notification) =>
      notification.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      notification.message.toLowerCase().includes(searchTerm.toLowerCase()),
  )

  // Only what is on screen: a search or another page can hide a selected notification.
  const selectedNotifications = filteredNotifications.filter((item) => selectedIds.has(item.id))

  if (!isLoaded) return <NotificationsLoading />

  if (!isAuthenticated) return <SignInRequired />

  return (
    <div className="container mx-auto px-4 py-8 max-w-6xl">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-8"
      >
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Notifications</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">
              Manage your notifications and preferences
            </p>
          </div>
          <div className="flex items-center gap-4">
            {stats && (
              <div className="text-right">
                <div className="text-2xl font-bold text-gray-900 dark:text-white">
                  {stats.unread}
                </div>
                <div className="text-sm text-gray-600 dark:text-gray-400">Unread</div>
              </div>
            )}
            <Link
              href="/profile?tab=notifications"
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors"
            >
              <Settings className="w-4 h-4" />
              Settings
            </Link>
          </div>
        </div>

        {/* Stats Cards */}
        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            {CATEGORIES.map((category) => (
              <motion.div
                key={category.value}
                whileHover={{ scale: 1.02 }}
                className="bg-white dark:bg-gray-800 rounded-lg p-4 border border-gray-200 dark:border-gray-700"
              >
                <div className="flex items-center gap-2 mb-2">
                  <div className={cn('w-3 h-3 rounded-full', category.color)} />
                  <span className="text-sm font-medium text-gray-900 dark:text-white">
                    {category.label}
                  </span>
                </div>
                <div className="text-2xl font-bold text-gray-900 dark:text-white">
                  {category.value === 'all' ? stats.total : (stats.byCategory[category.value] ?? 0)}
                </div>
              </motion.div>
            ))}
          </div>
        )}

        {/* Filters and Actions */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex flex-col sm:flex-row gap-4 flex-1">
            <Input
              type="search"
              aria-label="Search notifications"
              placeholder="Search notifications..."
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              leftIcon={<Search className="size-4" aria-hidden="true" />}
              className="sm:w-64"
            />
            <Select
              label="Category"
              hideLabel
              options={CATEGORIES}
              value={selectedCategory}
              onChange={(category) => {
                setSelectedCategory(category)
                setPage(1)
              }}
              leftIcon={<Filter className="size-4" aria-hidden="true" />}
              className="sm:w-44"
            />
          </div>

          {/* Bulk Actions */}
          <div className="flex items-center gap-2">
            {selectedNotifications.length > 0 && (
              <>
                <button
                  onClick={handleMarkSelectedAsRead}
                  disabled={markAsReadMutation.isPending}
                  className="flex items-center gap-2 px-3 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg transition-colors text-sm"
                >
                  <Check className="w-4 h-4" />
                  Mark Read ({selectedNotifications.length})
                </button>
                <button
                  onClick={handleDeleteSelected}
                  disabled={deleteMutation.isPending}
                  className="flex items-center gap-2 px-3 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg transition-colors text-sm"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete ({selectedNotifications.length})
                </button>
              </>
            )}
            <button
              onClick={() => markAllAsReadMutation.mutate()}
              disabled={markAllAsReadMutation.isPending}
              className="flex items-center gap-2 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors text-sm"
            >
              <Check className="w-4 h-4" />
              Mark All Read
            </button>
          </div>
        </div>

        {/* Notifications List */}
        <div className="bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden">
          {notificationsQuery.isPending ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <Bell className="w-12 h-12 text-gray-400 mx-auto mb-4 animate-pulse" />
                <p className="text-gray-600 dark:text-gray-400">Loading notifications...</p>
              </div>
            </div>
          ) : notificationsQuery.error ? (
            <div className="p-8 text-center">
              <p className="text-red-600 dark:text-red-400">
                Failed to load notifications: {getErrorMessage(notificationsQuery.error)}
              </p>
            </div>
          ) : filteredNotifications.length === 0 ? (
            <div className="p-8 text-center">
              <Bell className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 dark:text-gray-400">No notifications found</p>
            </div>
          ) : (
            <>
              {/* Select All Header */}
              <div className="p-4 border-b border-gray-200 dark:border-gray-700">
                <Checkbox
                  label={`Select all (${filteredNotifications.length})`}
                  checked={selectedNotifications.length === filteredNotifications.length}
                  onChange={handleSelectAll}
                />
              </div>

              {/* Notifications */}
              <div className="divide-y divide-gray-200 dark:divide-gray-700">
                {filteredNotifications.map((notification) => (
                  <motion.div
                    key={notification.id}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    className={cn(
                      'p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors',
                      !notification.isRead && 'bg-blue-50 dark:bg-blue-900/20',
                    )}
                  >
                    <div className="flex items-start gap-3">
                      <Checkbox
                        aria-label={`Select "${notification.title}"`}
                        checked={selectedIds.has(notification.id)}
                        onChange={() => handleSelectNotification(notification.id)}
                        className="mt-1"
                      />
                      <div
                        className="flex-1 min-w-0 cursor-pointer"
                        onClick={() => handleNotificationClick(notification)}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <h4 className="text-sm font-medium text-gray-900 dark:text-white truncate">
                            {notification.title}
                          </h4>
                          {!notification.isRead && (
                            <div className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0" />
                          )}
                          <span
                            className={cn(
                              'text-xs px-2 py-1 rounded',
                              'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-200',
                            )}
                          >
                            {notification.category}
                          </span>
                        </div>
                        <p className="text-sm text-gray-600 dark:text-gray-300 line-clamp-2">
                          {notification.message}
                        </p>
                        <div className="flex items-center gap-2 mt-2">
                          <span className="text-xs text-gray-500 dark:text-gray-400">
                            <LocalizedDate date={notification.createdAt} format="dateTime" />
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        {!notification.isRead && (
                          <button
                            type="button"
                            onClick={(ev) => {
                              ev.stopPropagation()
                              void handleMarkAsRead(notification.id)
                            }}
                            disabled={markAsReadMutation.isPending}
                            aria-label="Mark as read"
                            className="p-1 text-gray-400 hover:text-green-600 dark:hover:text-green-400 transition-colors"
                          >
                            <Check className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(ev) => {
                            ev.stopPropagation()
                            deleteMutation.mutate({
                              notificationId: notification.id,
                            })
                          }}
                          disabled={deleteMutation.isPending}
                          aria-label="Delete"
                          className="p-1 text-gray-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Pagination */}
        {pagination && pagination.pages > 1 && (
          <div className="px-6 py-4 border-t border-gray-200 dark:border-gray-700">
            <Pagination
              page={page}
              totalPages={pagination.pages}
              totalItems={pagination.total}
              itemsPerPage={pagination.limit}
              onPageChange={setPage}
            />
          </div>
        )}
      </motion.div>
    </div>
  )
}

export default NotificationsPage
