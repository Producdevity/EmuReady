'use client'

import { Pencil, Plus, SlidersHorizontal, Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { ADMIN_ROUTES } from '@/app/admin/config/routes'
import { getDeleteNote } from '@/app/admin/utils'
import {
  type AdminColumn,
  AdminPage,
  AdminTableView,
  type AdminTitleColumn,
  CannotDeleteDialog,
} from '@/components/admin'
import { EmulatorLogo } from '@/components/icons'
import { ActionMenuItem, ActionMenuLink, Button, useConfirmDialog } from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { EmulatorSortField } from '@/schemas/emulator'
import { type RouterOutput } from '@/types/trpc'
import getErrorMessage from '@/utils/getErrorMessage'
import { hasPermission, PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { reportCount } from '@/utils/report-count'
import { runWithToast } from '@/utils/runWithToast'
import { formatCountLabel, pluralize } from '@/utils/text'
import { Role } from '@orm'
import { AddEmulatorDialog } from './components/AddEmulatorDialog'
import { EmulatorAddresses } from './components/EmulatorAddresses'

type AdminEmulator = RouterOutput['emulators']['getForAdmin']['emulators'][number]

type ReportCounts = RouterOutput['emulators']['reportCounts']

interface EmulatorInUse {
  name: string
  reports: ReportCounts
}

function describeReports({ listings, pcListings }: ReportCounts) {
  return [
    listings > 0 && formatCountLabel('Handheld Report', listings),
    pcListings > 0 && formatCountLabel('PC Report', pcListings),
  ]
    .filter(Boolean)
    .join(' and ')
}

const COLUMNS: AdminColumn<AdminEmulator>[] = [
  {
    key: 'systemCount',
    label: 'Systems',
    width: 12,
    grow: 1.2,
    sortField: 'systemCount',
    inRow: 'detail',
    render: (emulator) => emulator.systems.map((system) => system.name).join(', '),
  },
  {
    key: 'listingCount',
    label: 'Reports',
    width: 9.5,
    sortField: 'listingCount',
    render: (emulator) => reportCount(emulator._count).toLocaleString('en'),
  },
  {
    key: 'addresses',
    label: 'Links',
    width: 9,
    render: (emulator) => <EmulatorAddresses emulator={emulator} />,
  },
]

const recordHref = (emulator: AdminEmulator) => `${ADMIN_ROUTES.EMULATORS}/${emulator.id}`
const settingsHref = (emulator: AdminEmulator) => `${recordHref(emulator)}/custom-fields`

export default function AdminEmulatorsClientPage() {
  const table = useAdminTable({ sortFields: EmulatorSortField.options })
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const viewer = api.users.me.useQuery().data
  const isDeveloper = viewer?.role === Role.DEVELOPER
  const canManage =
    hasPermission(viewer?.permissions, PERMISSIONS.MANAGE_EMULATORS) &&
    roleIncludesRole(viewer?.role, Role.ADMIN)
  const canManageSettings = hasPermission(viewer?.permissions, PERMISSIONS.MANAGE_CUSTOM_FIELDS)
  const canViewStatistics = hasPermission(viewer?.permissions, PERMISSIONS.VIEW_STATISTICS)

  const stats = api.emulators.stats.useQuery(undefined, { enabled: canViewStatistics })
  const query = api.emulators.getForAdmin.useQuery(
    {
      search: table.debouncedSearch || undefined,
      sortField: table.sortField ?? undefined,
      sortDirection: table.sortDirection ?? undefined,
      page: table.page,
      limit: table.limit,
    },
    { placeholderData: (previous) => previous },
  )
  const deleteEmulator = api.emulators.delete.useMutation()
  const [isAdding, setIsAdding] = useState(false)
  const [emulatorInUse, setEmulatorInUse] = useState<EmulatorInUse | null>(null)

  const titleColumn = useMemo<AdminTitleColumn<AdminEmulator>>(
    () => ({
      key: 'name',
      label: 'Emulator',
      width: 12,
      grow: 1,
      sortField: 'name',
      getTitle: (emulator) => ({
        title: emulator.name,
        leading: <EmulatorLogo name={emulator.name} logo={emulator.logo} />,
        href: canManage
          ? recordHref(emulator)
          : canManageSettings
            ? settingsHref(emulator)
            : undefined,
      }),
    }),
    [canManage, canManageSettings],
  )

  async function remove(emulator: AdminEmulator) {
    let reports: ReportCounts
    try {
      reports = await utils.emulators.reportCounts.fetch({ id: emulator.id }, { staleTime: 0 })
    } catch (error) {
      toast.error(`The reports of ${emulator.name} could not be counted: ${getErrorMessage(error)}`)
      return
    }
    if (reportCount(reports) > 0) {
      return setEmulatorInUse({ name: emulator.name, reports })
    }
    const confirmed = await confirm({
      title: `Delete ${emulator.name}?`,
      description: `Its settings are deleted too. ${getDeleteNote('emulator')}`,
      confirmText: 'Delete emulator',
      cancelText: 'Keep emulator',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    await runWithToast(async () => {
      await deleteEmulator.mutateAsync({ id: emulator.id })
      return `${emulator.name} deleted`
    }, 'Failed to delete the emulator')
    await Promise.all([
      utils.emulators.getForAdmin.invalidate(),
      utils.emulators.stats.invalidate(),
    ])
  }

  return (
    <AdminPage
      title={isDeveloper ? 'My emulators' : 'Emulators'}
      actions={
        canManage && (
          <Button icon={Plus} onClick={() => setIsAdding(true)}>
            Add emulator
          </Button>
        )
      }
      facts={
        !canViewStatistics || stats.isError
          ? undefined
          : [
              { value: stats.data?.total, label: pluralize('emulator', stats.data?.total) },
              { value: stats.data?.withListings, label: 'with reports' },
              { value: stats.data?.withSystems, label: 'with systems' },
            ]
      }
    >
      <AdminTableView
        label="Emulators"
        table={table}
        titleColumn={titleColumn}
        columns={COLUMNS}
        columnsStorageKey={storageKeys.columnVisibility.adminEmulators}
        searchLabel="Search emulators"
        rows={query.data?.emulators}
        getKey={(emulator) => emulator.id}
        query={query}
        pagination={query.data?.pagination}
        empty={
          table.debouncedSearch
            ? { title: 'No emulators found', detail: 'Try another name.' }
            : { title: 'No emulators yet' }
        }
        getMenuLabel={(emulator) => `Actions for ${emulator.name}`}
        renderMenu={
          canManage || canManageSettings
            ? (emulator) => (
                <>
                  {canManage && (
                    <ActionMenuLink icon={Pencil} label="Edit" href={recordHref(emulator)} />
                  )}
                  {canManageSettings && (
                    <ActionMenuLink
                      icon={SlidersHorizontal}
                      label="Settings"
                      href={settingsHref(emulator)}
                    />
                  )}
                  {canManage && (
                    <ActionMenuItem
                      icon={Trash2}
                      label="Delete"
                      isDanger
                      onSelect={() => void remove(emulator)}
                    />
                  )}
                </>
              )
            : undefined
        }
      />
      {isAdding && <AddEmulatorDialog onClose={() => setIsAdding(false)} />}
      {emulatorInUse && (
        <CannotDeleteDialog name={emulatorInUse.name} onClose={() => setEmulatorInUse(null)}>
          {`${describeReports(emulatorInUse.reports)} for this emulator. An emulator with reports stays. Reports that wait, were rejected or were deleted count too.`}
        </CannotDeleteDialog>
      )}
    </AdminPage>
  )
}
