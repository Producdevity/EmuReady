import { type ReactNode } from 'react'
import { Button, EmptyState, List, ListSkeleton, Pagination } from '@/components/ui'
import { useExistingPage } from '@/hooks/useExistingPage'
import { cn } from '@/lib/utils'
import { type AdminListQuery, type AdminPagination } from './admin-list.types'
import { AdminErrorState } from './AdminErrorState'
import { SplitListRow, type SplitListRowContent } from './SplitListRow'
import { SplitView, type SplitViewSteps } from './SplitView'

interface Props<TEntry extends { id: string }> {
  /** Names the list for screen readers. */
  label: string
  toolbar?: ReactNode
  notice?: ReactNode
  entries: readonly TEntry[] | undefined
  renderRow: (entry: TEntry) => SplitListRowContent
  query: AdminListQuery
  empty: { title: string; detail?: string; action?: { label: string; onClick: () => void } }
  pagination?: AdminPagination
  onPageChange?: (page: number) => void
  /** Entries can be selected for an action on all of them. */
  selection?: { ids: readonly string[]; toggle: (id: string, isSelected: boolean) => void }
  /** The bar for the selected entries. */
  bulkBar?: ReactNode
  openEntry: {
    current: TEntry | undefined
    openId: string | null
    open: (id: string) => void
    close: () => void
  }
  backLabel: string
  /** Buttons for the entries around the open one, for lists that are worked through in order. */
  steps?: SplitViewSteps
  /** Handled entries whose rows close. */
  leavingIds?: readonly string[]
  detail: ReactNode
}

/** A list with the open entry next to it, or in place of it on a phone. */
export function SplitList<TEntry extends { id: string }>(props: Props<TEntry>) {
  const { entries, query, openEntry, selection, pagination, onPageChange } = props

  useExistingPage({
    page: pagination?.page ?? 1,
    pageCount: query.isPlaceholderData ? undefined : pagination?.pages,
    onPageChange: (page) => onPageChange?.(page),
  })

  const list =
    query.error && !entries ? (
      <AdminErrorState error={query.error} onRetry={() => void query.refetch()} />
    ) : !entries ? (
      <ListSkeleton rows={8} />
    ) : entries.length === 0 ? (
      <EmptyState title={props.empty.title} detail={props.empty.detail}>
        {props.empty.action && (
          <Button variant="secondary" onClick={props.empty.action.onClick}>
            {props.empty.action.label}
          </Button>
        )}
      </EmptyState>
    ) : (
      <List
        surface="flat"
        aria-label={props.label}
        aria-busy={query.isFetching}
        className={cn('transition-opacity', query.isPlaceholderData && 'opacity-60')}
      >
        {entries.map((entry) => (
          <SplitListRow
            key={entry.id}
            {...props.renderRow(entry)}
            isOpen={openEntry.openId !== 'new' && openEntry.current?.id === entry.id}
            onOpen={() => openEntry.open(entry.id)}
            isLeaving={props.leavingIds?.includes(entry.id)}
            isSelected={selection?.ids.includes(entry.id)}
            onSelect={
              selection && ((isSelected: boolean) => selection.toggle(entry.id, isSelected))
            }
          />
        ))}
      </List>
    )

  return (
    <SplitView
      openId={openEntry.openId}
      onBack={openEntry.close}
      backLabel={props.backLabel}
      steps={props.steps}
      detail={props.detail}
      detailId={openEntry.current?.id}
      list={
        <>
          {props.toolbar}
          {props.notice}
          {list}
          {props.bulkBar}
          {pagination && onPageChange && pagination.pages > 1 && (
            <Pagination
              page={pagination.page}
              totalPages={pagination.pages}
              totalItems={pagination.total}
              itemsPerPage={pagination.limit}
              onPageChange={(page) => {
                onPageChange(page)
                window.scrollTo({ top: 0 })
              }}
            />
          )}
        </>
      }
    />
  )
}
