'use client'

import { Plus } from 'lucide-react'
import { type ReactNode } from 'react'
import {
  type AdminFact,
  type AdminListQuery,
  AdminPage,
  type AdminPagination,
  AdminToolbar,
  SplitList,
} from '@/components/admin'
import { type SplitListRowContent } from '@/components/admin/SplitListRow'
import { Button, FilterSelect, useConfirmDialog } from '@/components/ui'
import { type SelectChoice } from '@/components/ui/form/Select'
import { useOpenEntry, useSelection, useSortSelect } from '@/hooks/admin'
import { type UseAdminTableReturn } from '@/hooks/admin/useAdminTable'
import { runWithToast } from '@/utils/runWithToast'
import { type CatalogFormControl } from './catalog.types'
import { CatalogBulkDelete } from './CatalogBulkDelete'

interface CatalogRow extends Omit<SplitListRowContent, 'trailing'> {
  /** How often it is used, for example "12 reports". */
  count: string
}

interface Props<TEntry extends { id: string }, TSortField extends string> {
  title: string
  /** The kind of entry in the middle of a sentence, for example "device". */
  noun: string
  facts?: readonly AdminFact[]
  entries: readonly TEntry[] | undefined
  query: AdminListQuery
  pagination?: AdminPagination
  table: UseAdminTableReturn<TSortField>
  sortFields: readonly TSortField[]
  sorts: readonly SelectChoice[]
  searchLabel: string
  filters?: ReactNode
  isFiltered?: boolean
  renderRow: (entry: TEntry) => CatalogRow
  isInUse: (entry: TEntry) => boolean
  /** Deletes the entry after the person confirmed it. */
  remove: (entry: TEntry) => Promise<unknown>
  /** False stops the usual question, because the page asks in its own way. */
  shouldConfirmDelete?: (entry: TEntry) => boolean
  refresh: () => Promise<unknown>
  /** Adds checkboxes and a way to delete the selected entries. */
  canSelect?: boolean
  /** False leaves out the button to add an entry. */
  canChange?: boolean
  renderForm: (control: CatalogFormControl<TEntry>) => ReactNode
  children?: ReactNode
}

/** A list of the catalog with the form of the open entry next to it. */
export function CatalogPage<TEntry extends { id: string }, TSortField extends string>(
  props: Props<TEntry, TSortField>,
) {
  const { noun, table, canChange = true } = props
  const openEntry = useOpenEntry(props.entries)
  const sortSelect = useSortSelect(table, props.sortFields)
  const confirm = useConfirmDialog()
  const { current, isNew } = openEntry
  const selection = useSelection(
    JSON.stringify([table.page, table.debouncedSearch, table.additionalParams, sortSelect.value]),
  )
  const isSearching = Boolean(table.debouncedSearch) || Boolean(props.isFiltered)

  async function remove(entry: TEntry) {
    if (props.shouldConfirmDelete?.(entry) === false) return
    const confirmed = await confirm({
      title: `Delete ${props.renderRow(entry).title}?`,
      description: 'You cannot undo this.',
      confirmText: `Delete ${noun}`,
      cancelText: `Keep ${noun}`,
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    const succeeded = await runWithToast(async () => {
      await props.remove(entry)
      return `${props.renderRow(entry).title} deleted`
    }, `Failed to delete the ${noun}`)
    if (!succeeded) return
    openEntry.openNextAfter(entry.id)
    await props.refresh()
  }

  const form =
    (current ?? (isNew && canChange))
      ? props.renderForm({
          entry: current,
          isInUse: current ? props.isInUse(current) : false,
          onSaved: async (id) => {
            await props.refresh()
            if (isNew) openEntry.open(id)
          },
          onCancel: openEntry.close,
          onDelete: () => {
            if (current) void remove(current)
          },
        })
      : null

  return (
    <AdminPage
      title={props.title}
      facts={props.facts}
      isHeaderHiddenOnPhone={openEntry.openId !== null}
      actions={
        canChange && (
          <Button icon={Plus} onClick={openEntry.openNew}>
            {`Add ${noun}`}
          </Button>
        )
      }
    >
      <SplitList
        label={props.title}
        toolbar={
          <AdminToolbar
            search={{ value: table.search, onChange: table.setSearch, label: props.searchLabel }}
          >
            {props.filters}
            <FilterSelect label="Sort" options={props.sorts} {...sortSelect} />
          </AdminToolbar>
        }
        entries={props.entries}
        renderRow={(entry) => {
          const { count, ...row } = props.renderRow(entry)
          return { ...row, trailing: <span className="text-soft tabular-nums">{count}</span> }
        }}
        query={props.query}
        empty={
          isSearching
            ? { title: 'Nothing found', detail: 'Try another search or filter.' }
            : { title: 'Nothing here yet' }
        }
        selection={props.canSelect ? selection : undefined}
        bulkBar={
          props.canSelect && (
            <CatalogBulkDelete
              noun={noun}
              entries={props.entries ?? []}
              selectedIds={selection.ids}
              onSelect={selection.set}
              getName={(entry) => props.renderRow(entry).title}
              isInUse={props.isInUse}
              remove={props.remove}
              onDone={props.refresh}
            />
          )
        }
        pagination={props.pagination}
        onPageChange={table.setPage}
        openEntry={openEntry}
        backLabel={props.title}
        detail={form}
      />
      {props.children}
    </AdminPage>
  )
}
