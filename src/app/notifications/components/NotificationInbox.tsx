'use client'

import { keepPreviousData } from '@tanstack/react-query'
import { Check, CheckCheck, ListChecks, Search, Settings } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { type NotificationItem } from '@/app/notifications/notification'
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
} from '@/components/ui'
import useDebouncedValue from '@/hooks/useDebouncedValue'
import { api } from '@/lib/api'
import { useLocalizedDate } from '@/utils/date'
import toggleInSet from '@/utils/toggleInSet'
import { type NotificationKind, NotificationKinds } from './NotificationKinds'
import { NotificationRow } from './NotificationRow'
import { SelectionBar } from './SelectionBar'

const PAGE_SIZE = 20
const SEARCH_DELAY_MS = 300
const SETTINGS_HREF = '/profile?tab=notifications'

type ReadFilter = 'all' | 'unread'

function focusOnMount(element: HTMLElement | null) {
  element?.focus()
}

export function NotificationInbox() {
  const router = useRouter()
  const { formatDay } = useLocalizedDate()
  const resultsRef = useRef<HTMLElement>(null)
  const [kind, setKind] = useState<NotificationKind>('all')
  const [readFilter, setReadFilter] = useState<ReadFilter>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [page, setPage] = useState(1)
  /** Null outside the select mode. */
  const [selectedIds, setSelectedIds] = useState<ReadonlySet<string> | null>(null)
  const actions = useNotificationActions()
  const search = useDebouncedValue(searchTerm.trim(), SEARCH_DELAY_MS)

  const statsQuery = api.notifications.getNotificationStats.useQuery()
  const inboxQuery = api.notifications.get.useQuery(
    {
      limit: PAGE_SIZE,
      page,
      category: kind === 'all' ? undefined : kind,
      isRead: readFilter === 'unread' ? false : undefined,
      search: search || undefined,
    },
    { placeholderData: keepPreviousData },
  )

  const stats = statsQuery.data
  const pagination = inboxQuery.data?.pagination
  const shown = (inboxQuery.data?.notifications ?? [])
    .filter((notification) => !actions.isGone(notification.id))
    .map(actions.withReadState)
  const notifications = shown.filter((notification) => !actions.isRemoved(notification.id))
  const selected = notifications.filter((notification) => selectedIds?.has(notification.id))
  const isFiltered = kind !== 'all' || readFilter !== 'all' || search !== ''

  function showFrom(nextPage: number) {
    setPage(nextPage)
    if (selectedIds) setSelectedIds(new Set())
  }

  /** The row that had the focus can be gone after an action. */
  function focusResults() {
    resultsRef.current?.focus({ preventScroll: true })
  }

  function remove(items: readonly NotificationItem[]) {
    focusResults()
    const isPageEmpty = page > 1 && items.length >= notifications.length
    if (isPageEmpty) setPage(page - 1)
    actions.remove(items, () => {
      if (isPageEmpty) setPage(page)
    })
  }

  const startSelecting = () => setSelectedIds(new Set())

  return (
    <div className="page-width pt-5 pb-16 desk:pt-7">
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
              <Button
                variant="secondary"
                icon={Check}
                disabled={!stats?.unread}
                onClick={actions.markAllRead}
              >
                Mark all read
              </Button>
              <Button
                variant="secondary"
                disabled={notifications.length === 0}
                onClick={startSelecting}
              >
                Select
              </Button>
              <Button asChild variant="secondary" size="icon" icon={Settings}>
                <Link href={SETTINGS_HREF} title="Settings">
                  <span className="sr-only">Settings</span>
                </Link>
              </Button>
            </div>
            <ActionMenu label="Notification actions" className="desk:hidden">
              <ActionMenuItem
                icon={CheckCheck}
                label="Mark all read"
                disabled={!stats?.unread}
                onSelect={actions.markAllRead}
              />
              <ActionMenuItem
                icon={ListChecks}
                label="Select"
                disabled={notifications.length === 0}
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
              aria-label="Search notifications"
              placeholder="Search notifications"
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value)
                showFrom(1)
              }}
              leftIcon={<Search className="size-5" />}
              className="flex-[1_1_15rem]"
            />
            <SegmentedControl
              label="Read or unread"
              options={[
                { value: 'all', label: 'All' },
                { value: 'unread', label: 'Unread', count: stats?.unread },
              ]}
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
                error={inboxQuery.error}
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
                    isLeaving={actions.isRemoved(notification.id)}
                    onGone={() => actions.markGone(notification.id)}
                    onSelect={() =>
                      setSelectedIds(toggleInSet(new Set(selectedIds), notification.id))
                    }
                    onMarkRead={() => void actions.markRead([notification])}
                    onDelete={() => remove([notification])}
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
              itemCount={notifications.length}
              onSelectAll={() =>
                setSelectedIds(
                  new Set(
                    selected.length === notifications.length
                      ? []
                      : notifications.map((item) => item.id),
                  ),
                )
              }
              onMarkRead={() => {
                void actions.markRead(selected)
                setSelectedIds(null)
                focusResults()
              }}
              onDelete={() => {
                remove(selected)
                setSelectedIds(null)
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
