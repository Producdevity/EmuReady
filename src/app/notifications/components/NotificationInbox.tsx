'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { CheckCheck, ListChecks, Search, Settings } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { useNotificationActions } from '@/app/notifications/useNotificationActions'
import {
  ActionMenu,
  ActionMenuItem,
  Button,
  EmptyState,
  GroupedList,
  Input,
  ListSkeleton,
  LoadError,
  Pagination,
  SegmentedControl,
  useConfirmDialog,
} from '@/components/ui'
import { api } from '@/lib/api'
import { useLocalizedDate } from '@/utils/date'
import { formatCountLabel } from '@/utils/text'
import toggleInSet from '@/utils/toggleInSet'
import { type NotificationKind, NotificationKinds } from './NotificationKinds'
import { NotificationRow } from './NotificationRow'
import { SelectionBar } from './SelectionBar'

const PAGE_SIZE = 20
const SETTINGS_HREF = '/profile?tab=notifications'

const READ_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'unread', label: 'Unread' },
] as const

type ReadFilter = (typeof READ_OPTIONS)[number]['value']

function focusOnMount(element: HTMLElement | null) {
  element?.focus()
}

export function NotificationInbox() {
  const router = useRouter()
  const confirm = useConfirmDialog()
  const { formatDay } = useLocalizedDate()
  const resultsRef = useRef<HTMLElement>(null)
  const [kind, setKind] = useState<NotificationKind>('all')
  const [readFilter, setReadFilter] = useState<ReadFilter>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [page, setPage] = useState(1)
  /** Null outside the select mode. */
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string> | null>(null)
  const actions = useNotificationActions()

  const statsQuery = api.notifications.getNotificationStats.useQuery()
  const inboxQuery = api.notifications.get.useQuery(
    {
      limit: PAGE_SIZE,
      page,
      category: kind === 'all' ? undefined : kind,
      isRead: readFilter === 'unread' ? false : undefined,
    },
    { placeholderData: keepPreviousData },
  )

  const stats = statsQuery.data
  const pagination = inboxQuery.data?.pagination
  const notifications = inboxQuery.data?.notifications ?? []
  const search = searchTerm.trim().toLowerCase()
  const shown = notifications.filter((notification) =>
    `${notification.title} ${notification.message}`.toLowerCase().includes(search),
  )
  const selected = shown.filter((notification) => selectedIds?.has(notification.id))
  const isFiltered = kind !== 'all' || readFilter !== 'all' || search !== ''

  function showFrom(nextPage: number) {
    setPage(nextPage)
    if (selectedIds) setSelectedIds(new Set())
  }

  /** The row that had the focus can be gone after an action. */
  function focusResults() {
    resultsRef.current?.focus({ preventScroll: true })
  }

  async function markRead(ids: readonly string[]) {
    const isRemovedFromView = readFilter === 'unread'
    if (isRemovedFromView) focusResults()
    const isDone = await actions.markRead(ids)
    if (isDone && isRemovedFromView) leaveEmptyPage(ids.length)
  }

  async function remove(ids: readonly string[]) {
    focusResults()
    if (await actions.remove(ids)) leaveEmptyPage(ids.length)
  }

  function leaveEmptyPage(removedCount: number) {
    if (page > 1 && removedCount >= notifications.length) setPage(page - 1)
  }

  async function markSelectedRead() {
    await markRead(selected.filter((item) => !item.isRead).map((item) => item.id))
    setSelectedIds(null)
  }

  async function removeSelected() {
    const ids = selected.map((notification) => notification.id)
    const isConfirmed = await confirm({
      title: `Delete ${formatCountLabel('notification', ids.length)}?`,
      description: 'Deleted notifications cannot be restored.',
      confirmText: 'Delete',
      confirmVariant: 'danger',
    })
    if (!isConfirmed) return
    await remove(ids)
    setSelectedIds(null)
  }

  const startSelecting = () => setSelectedIds(new Set())

  return (
    <div className="page-width pt-6 pb-8 desk:pt-10">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-x-4 gap-y-3.5">
        <div>
          <h1 className="text-title">Notifications</h1>
          <p className="mt-1 min-h-6 text-soft tabular-nums">
            {stats && (stats.unread > 0 ? `${stats.unread} unread` : 'No unread notifications')}
          </p>
        </div>
        {selectedIds ? (
          <Button
            variant="secondary"
            ref={focusOnMount}
            onClick={() => {
              setSelectedIds(null)
              focusResults()
            }}
          >
            Cancel
          </Button>
        ) : (
          <>
            <div className="flex flex-wrap gap-3 max-desk:hidden">
              <Button asChild variant="secondary" icon={Settings}>
                <Link href={SETTINGS_HREF}>Settings</Link>
              </Button>
              <Button variant="secondary" disabled={shown.length === 0} onClick={startSelecting}>
                Select
              </Button>
              <Button
                variant="secondary"
                disabled={!stats?.unread || actions.isBusy}
                onClick={actions.markAllRead}
              >
                Mark all read
              </Button>
            </div>
            <ActionMenu label="Notification actions" className="desk:hidden">
              <ActionMenuItem
                icon={CheckCheck}
                label="Mark all read"
                disabled={!stats?.unread || actions.isBusy}
                onSelect={actions.markAllRead}
              />
              <ActionMenuItem
                icon={ListChecks}
                label="Select"
                disabled={shown.length === 0}
                onSelect={startSelecting}
              />
              <ActionMenuItem
                icon={Settings}
                label="Settings"
                onSelect={() => router.push(SETTINGS_HREF)}
              />
            </ActionMenu>
          </>
        )}
      </header>

      <div className="grid items-start gap-3.5 desk:grid-cols-[20rem_minmax(0,1fr)] desk:gap-8">
        <NotificationKinds
          stats={stats}
          value={kind}
          onChange={(nextKind) => {
            setKind(nextKind)
            showFrom(1)
          }}
        />

        <div className="min-w-0">
          <div className="flex flex-wrap gap-3.5">
            <Input
              type="search"
              aria-label="Search notifications on this page"
              placeholder="Search notifications on this page"
              value={searchTerm}
              onChange={(event) => setSearchTerm(event.target.value)}
              leftIcon={<Search className="size-5" />}
              className="flex-[1_1_15rem]"
            />
            <SegmentedControl
              label="Read or unread"
              options={READ_OPTIONS}
              value={readFilter}
              onChange={(nextFilter) => {
                setReadFilter(nextFilter)
                showFrom(1)
              }}
              className="max-sm:w-full desk:w-60"
            />
          </div>

          <section
            ref={resultsRef}
            tabIndex={-1}
            aria-label="Notifications"
            aria-busy={inboxQuery.isFetching}
            className="mt-7 outline-none"
          >
            {inboxQuery.isPending ? (
              <ListSkeleton rows={6} />
            ) : inboxQuery.isError ? (
              <LoadError
                title="Your notifications could not be loaded"
                onRetry={() => inboxQuery.refetch()}
              />
            ) : shown.length === 0 ? (
              <EmptyState
                title={isFiltered ? 'No notifications match your filters' : 'No notifications'}
                detail={
                  isFiltered
                    ? undefined
                    : 'New comments, votes and reports for your games appear here.'
                }
                className="rounded-card bg-card-face shadow-raised"
              />
            ) : (
              <GroupedList
                items={shown}
                getHeading={(notification) => formatDay(notification.createdAt)}
              >
                {(notification) => (
                  <NotificationRow
                    key={notification.id}
                    notification={notification}
                    isSelected={selectedIds && selectedIds.has(notification.id)}
                    isBusy={actions.isBusy}
                    onSelect={() =>
                      setSelectedIds(toggleInSet(new Set(selectedIds), notification.id))
                    }
                    onMarkRead={() => markRead([notification.id])}
                    onDelete={() => remove([notification.id])}
                  />
                )}
              </GroupedList>
            )}
          </section>

          {pagination && (
            <Pagination
              page={page}
              totalPages={pagination.pages}
              totalItems={pagination.total}
              itemsPerPage={pagination.limit}
              onPageChange={(nextPage) => {
                showFrom(nextPage)
                focusResults()
                resultsRef.current?.scrollIntoView({ block: 'nearest' })
              }}
            />
          )}

          {selectedIds && (
            <SelectionBar
              selectedCount={selected.length}
              itemCount={shown.length}
              isBusy={actions.isBusy}
              onSelectAll={() =>
                setSelectedIds(
                  new Set(selected.length === shown.length ? [] : shown.map((item) => item.id)),
                )
              }
              onMarkRead={markSelectedRead}
              onDelete={removeSelected}
            />
          )}
        </div>
      </div>
    </div>
  )
}
