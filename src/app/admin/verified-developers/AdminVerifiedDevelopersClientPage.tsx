'use client'

import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import * as z from 'zod'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import {
  type AdminColumn,
  AdminPage,
  AdminTableView,
  type AdminTitleColumn,
} from '@/components/admin'
import { EmailText } from '@/components/admin/EmailText'
import { EmulatorName } from '@/components/listings/EmulatorName'
import {
  ActionMenuItem,
  Autocomplete,
  Avatar,
  Button,
  LocalizedDate,
  useConfirmDialog,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import {
  useChosenEmulator,
  useEmulatorOptions,
} from '@/features/emulators/client/hooks/useEmulatorOptions'
import { useAdminFilters, useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { VerifiedDeveloperSortField } from '@/schemas/verifiedDeveloper'
import { type RouterOutput } from '@/types/trpc'
import { runWithToast } from '@/utils/runWithToast'
import { pluralize } from '@/utils/text'
import { DeveloperDialog } from './components/DeveloperDialog'

type Row = RouterOutput['verifiedDevelopers']['getVerifiedDevelopers']['verifiedDevelopers'][number]

const FiltersSchema = z.object({ emulatorId: z.uuid().nullable().catch(null) })

const getName = (row: Row) => row.user.name ?? row.user.email

const TITLE_COLUMN: AdminTitleColumn<Row> = {
  key: 'user',
  label: 'Developer',
  width: 14,
  grow: 1,
  sortField: 'user.name',
  getTitle: (row) => ({
    title: getName(row),
    detail: <EmailText email={row.user.email} />,
    leading: <Avatar name={getName(row)} src={row.user.profileImage} />,
    href: `${ADMIN_ROUTES.USERS}/${row.user.id}`,
  }),
}

const COLUMNS: AdminColumn<Row>[] = [
  {
    key: 'emulator',
    label: 'Emulator',
    width: 9,
    sortField: 'emulator.name',
    inRow: 'trailing',
    render: (row) => <EmulatorName emulator={row.emulator} />,
  },
  {
    key: 'notes',
    label: 'Note',
    width: 10,
    grow: 1,
    render: (row) => row.notes,
  },
  {
    key: 'verifier',
    label: 'Added by',
    width: 8,
    render: (row) => (row.verifier ? (row.verifier.name ?? row.verifier.email) : 'Deleted account'),
  },
  {
    key: 'verifiedAt',
    label: 'Added',
    width: 7.5,
    sortField: 'verifiedAt',
    render: (row) => <LocalizedDate date={row.verifiedAt} format="date" />,
  },
]

export default function AdminVerifiedDevelopersClientPage() {
  const table = useAdminTable({
    sortFields: VerifiedDeveloperSortField.options,
    defaultSortField: 'verifiedAt',
    defaultSortDirection: 'desc',
  })
  const { filters, setFilter, clearAll } = useAdminFilters(table, FiltersSchema)
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const emulatorOptions = useEmulatorOptions()
  const chosenEmulator = useChosenEmulator(filters.emulatorId)
  const removeDeveloper = api.verifiedDevelopers.removeVerifiedDeveloper.useMutation()
  const [isAdding, setIsAdding] = useState(false)
  const [edited, setEdited] = useState<Row | null>(null)
  const query = api.verifiedDevelopers.getVerifiedDevelopers.useQuery(
    {
      page: table.page,
      limit: table.limit,
      search: table.debouncedSearch || null,
      emulatorFilter: filters.emulatorId,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
    },
    { placeholderData: (previous) => previous },
  )
  const totals = api.verifiedDevelopers.totals.useQuery()
  const isFiltered = Boolean(table.debouncedSearch || filters.emulatorId)

  async function remove(row: Row) {
    const confirmed = await confirm({
      title: `Remove ${getName(row)} from ${row.emulator.name}?`,
      description: `Reports verified by ${getName(row)} stay verified.`,
      confirmText: 'Remove developer',
      cancelText: 'Keep developer',
    })
    if (!confirmed) return
    await runWithToast(async () => {
      await removeDeveloper.mutateAsync({ id: row.id })
      return `${getName(row)} removed from ${row.emulator.name}`
    }, 'Failed to remove the developer')
    await utils.verifiedDevelopers.invalidate()
  }

  return (
    <AdminPage
      title="Verified developers"
      subtitle="Developers who can change the settings of their emulator and verify reports."
      facts={
        totals.isError
          ? undefined
          : [
              {
                value: totals.data?.developers,
                label: pluralize('developer', totals.data?.developers),
              },
              {
                value: totals.data?.emulators,
                label: `${pluralize('emulator', totals.data?.emulators)} with a developer`,
              },
            ]
      }
      actions={
        <Button icon={Plus} onClick={() => setIsAdding(true)}>
          Add developer
        </Button>
      }
    >
      <AdminTableView
        label="Verified developers"
        table={table}
        titleColumn={TITLE_COLUMN}
        columns={COLUMNS}
        columnsStorageKey={storageKeys.columnVisibility.adminVerifiedDevelopers}
        searchLabel="Search developer, emulator or note"
        filters={
          <Autocomplete
            aria-label="Emulator"
            value={filters.emulatorId}
            onChange={(emulatorId) => setFilter('emulatorId', emulatorId)}
            options={emulatorOptions}
            selectedOption={chosenEmulator}
            placeholder="All emulators"
            searchPlaceholder="Search emulators"
            className="min-w-48"
          />
        }
        clear={{
          isActive: isFiltered,
          onClear: () => {
            table.resetFilters()
            clearAll()
          },
        }}
        rows={query.data?.verifiedDevelopers}
        getKey={(row) => row.id}
        query={query}
        pagination={query.data?.pagination}
        empty={
          isFiltered
            ? { title: 'No developers found', detail: 'Try another search or emulator.' }
            : { title: 'No verified developers yet' }
        }
        getMenuLabel={(row) => `Actions for ${getName(row)}, ${row.emulator.name}`}
        renderMenu={(row) => (
          <>
            <ActionMenuItem icon={Pencil} label="Edit" onSelect={() => setEdited(row)} />
            <ActionMenuItem
              icon={Trash2}
              label="Remove"
              isDanger
              onSelect={() => void remove(row)}
            />
          </>
        )}
      />
      {isAdding && <DeveloperDialog onClose={() => setIsAdding(false)} />}
      {edited && <DeveloperDialog developer={edited} onClose={() => setEdited(null)} />}
    </AdminPage>
  )
}
