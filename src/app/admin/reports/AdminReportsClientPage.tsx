'use client'

import { useState } from 'react'
import * as z from 'zod'
import { AdminPage, AdminToolbar, SplitList, StatusBadge } from '@/components/admin'
import { FilterSelect, SegmentedControl, useConfirmDialog } from '@/components/ui'
import { REPORT_KINDS } from '@/data/report-kinds'
import { DeleteReportDialog } from '@/features/reports/delete/client/DeleteReportDialog'
import { useReportDeletion } from '@/features/reports/delete/client/useReportDeletion'
import {
  canManageDeletedReports,
  isAuthorNotifiedOfDeletion,
} from '@/features/reports/delete/shared/report-delete.rules'
import { FLAG_REASON_NAMES } from '@/features/reports/flag/shared/flag-reasons'
import { FLAG_SORT_FIELDS } from '@/features/reports/flag/shared/report-flag.schemas'
import { AdminUserFlags } from '@/features/users/flag/client/admin/AdminUserFlags'
import { useAdminFilters, useAdminTable, useEditedEntry, useSortSelect } from '@/hooks/admin'
import { useRefreshReportLists } from '@/hooks/useRefreshReportLists'
import { api } from '@/lib/api'
import { hasPermission, PERMISSIONS } from '@/utils/permission-system'
import { runWithToast } from '@/utils/runWithToast'
import { ReportReason, ReportStatus } from '@orm'
import {
  type AdminReportWithDetails,
  isAdminReportKind,
  toHandheldAdminReport,
  toPcAdminReport,
} from './adminReport'
import { FlagCard } from './components/FlagCard'

const ALL_STATUSES = 'ALL'
const OPEN = 'OPEN'

const FiltersSchema = z.object({
  type: z.enum(['handheld', 'pc', 'users']).catch('handheld'),
  reason: z.union([z.enum(ReportReason), z.literal('')]).catch(''),
  status: z.union([z.enum(ReportStatus), z.enum([OPEN, ALL_STATUSES])]).catch(OPEN),
})

const REASONS: { value: ReportReason | ''; label: string }[] = [
  { value: '', label: 'All' },
  ...Object.values(ReportReason).map((reason) => ({
    value: reason,
    label: FLAG_REASON_NAMES[reason],
  })),
]

const STATUSES = [
  { value: OPEN, label: 'Open' },
  { value: ReportStatus.PENDING, label: 'Pending' },
  { value: ReportStatus.UNDER_REVIEW, label: 'In review' },
  { value: ReportStatus.RESOLVED, label: 'Resolved' },
  { value: ReportStatus.DISMISSED, label: 'Dismissed' },
  { value: ALL_STATUSES, label: 'All' },
] as const

const FINAL_STATUSES: readonly ReportStatus[] = [ReportStatus.RESOLVED, ReportStatus.DISMISSED]

const SORTS = [
  { value: 'createdAt:desc', label: 'Newest first' },
  { value: 'createdAt:asc', label: 'Oldest first' },
  { value: 'status:asc', label: 'Status' },
  { value: 'reason:asc', label: 'Reason' },
]

export default function AdminReportsClientPage() {
  const table = useAdminTable({
    sortFields: FLAG_SORT_FIELDS,
    defaultLimit: 20,
    defaultSortField: 'createdAt',
    defaultSortDirection: 'desc',
  })
  const { filters, setFilter } = useAdminFilters(table, FiltersSchema)
  const isUsers = filters.type === 'users'
  const isPc = filters.type === 'pc'
  const viewer = api.users.me.useQuery().data
  const canManage = hasPermission(viewer?.permissions, PERMISSIONS.MANAGE_USER_BANS)
  const canSeeStatistics = hasPermission(viewer?.permissions, PERMISSIONS.VIEW_STATISTICS)
  const utils = api.useUtils()
  const refreshLists = useRefreshReportLists()
  const confirm = useConfirmDialog()

  const input = {
    search: table.debouncedSearch || undefined,
    reason: filters.reason || undefined,
    isOpen: filters.status === OPEN || undefined,
    status: filters.status === OPEN || filters.status === ALL_STATUSES ? undefined : filters.status,
    sortField: table.sortField ?? undefined,
    sortDirection: table.sortDirection ?? undefined,
    page: table.page,
    limit: table.limit,
  }
  const handheldQuery = api.listingReports.get.useQuery(input, {
    enabled: !isPc && !isUsers,
    placeholderData: (previous) => previous,
  })
  const pcQuery = api.pcListingReports.get.useQuery(input, {
    enabled: isPc,
    placeholderData: (previous) => previous,
  })
  const handheldStats = api.listingReports.stats.useQuery(undefined, { enabled: canSeeStatistics })
  const pcStats = api.pcListingReports.stats.useQuery(undefined, { enabled: canSeeStatistics })
  const query = isPc ? pcQuery : handheldQuery
  const userStats = api.userFlags.countOpen.useQuery(undefined, { enabled: canSeeStatistics })
  const stats = isPc ? pcStats.data : handheldStats.data
  const flags: AdminReportWithDetails[] | undefined = isPc
    ? pcQuery.data?.reports.map(toPcAdminReport)
    : handheldQuery.data?.reports.map(toHandheldAdminReport)

  const sortSelect = useSortSelect(table, FLAG_SORT_FIELDS)
  const openEntry = useEditedEntry(flags)
  const { current } = openEntry
  const updateHandheld = api.listingReports.updateStatus.useMutation()
  const updatePc = api.pcListingReports.updateStatus.useMutation()
  const deleteHandheld = api.listingReports.delete.useMutation()
  const deletePc = api.pcListingReports.delete.useMutation()
  const deletion = useReportDeletion(isPc ? 'pc' : 'handheld')
  const [flagWithDeletedReport, setFlagWithDeletedReport] = useState<AdminReportWithDetails | null>(
    null,
  )

  function refresh() {
    const router = isPc ? utils.pcListingReports : utils.listingReports
    return Promise.all([router.invalidate(), refreshLists()])
  }

  async function save(
    flag: AdminReportWithDetails,
    status: ReportStatus,
    reviewNotes: string | undefined,
  ) {
    const mutation = flag.kind === 'pc' ? updatePc : updateHandheld
    const succeeded = await runWithToast(async () => {
      await mutation.mutateAsync({ id: flag.id, status, reviewNotes })
      return 'Flag saved.'
    }, 'Failed to save the flag')
    if (succeeded) openEntry.forgetChanges()
    if (succeeded && filters.status === OPEN && FINAL_STATUSES.includes(status)) {
      openEntry.openNextAfter(flag.id)
    }
    await refresh()
  }

  async function remove(flag: AdminReportWithDetails) {
    const confirmed = await confirm({
      title: 'Delete this flag?',
      description: 'The report stays. The flag and its review note are deleted.',
      confirmText: 'Delete flag',
      cancelText: 'Keep flag',
      confirmVariant: 'danger',
    })
    if (!confirmed) return
    const mutation = flag.kind === 'pc' ? deletePc : deleteHandheld
    const succeeded = await runWithToast(async () => {
      await mutation.mutateAsync({ id: flag.id })
      return 'Flag deleted.'
    }, 'Failed to delete the flag')
    if (succeeded) openEntry.openNextAfter(flag.id)
    await refresh()
  }

  async function changeType(type: string) {
    if (isAdminReportKind(type) && (await openEntry.leave())) setFilter('type', type)
  }

  function withPending(label: string, pending: number | undefined) {
    return pending === undefined ? label : `${label} ${pending.toLocaleString('en')}`
  }

  return (
    <AdminPage
      title={isUsers ? 'User flags' : 'Flagged reports'}
      isHeaderHiddenOnPhone={openEntry.openId !== null}
      facts={
        !isUsers && canSeeStatistics
          ? [
              { value: stats?.pending, label: 'pending' },
              { value: stats?.underReview, label: 'in review' },
              { value: stats?.resolved, label: 'resolved' },
              { value: stats?.dismissed, label: 'dismissed' },
            ]
          : undefined
      }
      actions={
        <SegmentedControl
          label="Type"
          options={[
            { value: 'handheld', label: withPending('Handheld', handheldStats.data?.pending) },
            { value: 'pc', label: withPending('PC', pcStats.data?.pending) },
            { value: 'users', label: withPending('Users', userStats.data) },
          ]}
          value={filters.type}
          onChange={(type) => void changeType(type)}
        />
      }
    >
      {isUsers ? (
        <>
          <AdminToolbar
            search={{
              value: table.search,
              onChange: table.setSearch,
              label: 'Search by user or reporter name',
            }}
          >
            <FilterSelect
              label="Status"
              options={STATUSES.filter((option) => option.value !== OPEN)}
              value={filters.status === OPEN ? ALL_STATUSES : filters.status}
              onChange={(status) => setFilter('status', status)}
            />
          </AdminToolbar>
          <AdminUserFlags
            query={{
              search: input.search,
              status: input.status,
              page: table.page,
              limit: table.limit,
            }}
            canManage={canManage}
            onPageChange={table.setPage}
          />
        </>
      ) : (
        <SplitList
          label={`Flagged ${REPORT_KINDS[isPc ? 'pc' : 'handheld'].label}s`}
          backLabel="Flagged reports"
          entries={flags}
          query={query}
          pagination={query.data?.pagination}
          onPageChange={table.setPage}
          openEntry={openEntry}
          empty={
            table.debouncedSearch || filters.reason || filters.status !== OPEN
              ? { title: 'No flags found', detail: 'Try another search or filter.' }
              : { title: 'No open flags', detail: 'Reports that users flag appear here.' }
          }
          toolbar={
            <AdminToolbar
              search={{ value: table.search, onChange: table.setSearch, label: 'Search flags' }}
            >
              <FilterSelect
                label="Status"
                options={STATUSES}
                value={filters.status}
                onChange={(status) => setFilter('status', status)}
              />
              <FilterSelect
                label="Reason"
                options={REASONS}
                value={filters.reason}
                onChange={(reason) => setFilter('reason', reason)}
              />
              <FilterSelect label="Sort" options={SORTS} {...sortSelect} />
            </AdminToolbar>
          }
          renderRow={(flag) => ({
            title: flag.compatibilityReport.game.title,
            detail: `${FLAG_REASON_NAMES[flag.reason]}, by ${flag.reportedBy.name ?? 'an unnamed user'}`,
            trailing: <StatusBadge status={flag.status} />,
          })}
          detail={
            current && (
              <FlagCard
                key={`${current.id}:${current.status}:${current.reviewNotes}`}
                flag={current}
                canManage={canManage}
                isSaving={updateHandheld.isPending || updatePc.isPending}
                onChange={openEntry.setHasChanges}
                onSave={(status, notes) => void save(current, status, notes)}
                onDelete={() => void remove(current)}
                onDeleteReport={
                  canManageDeletedReports(viewer?.permissions)
                    ? () => setFlagWithDeletedReport(current)
                    : undefined
                }
              />
            )
          }
        />
      )}
      {flagWithDeletedReport && (
        <DeleteReportDialog
          report={{
            game: { title: flagWithDeletedReport.compatibilityReport.game.title },
            emulator: { name: flagWithDeletedReport.compatibilityReport.emulatorName },
            author: flagWithDeletedReport.compatibilityReport.author,
          }}
          isAuthorNotified={isAuthorNotifiedOfDeletion(
            flagWithDeletedReport.compatibilityReport.author?.id,
            viewer?.id,
          )}
          isDeleting={deletion.isDeleting}
          onClose={() => setFlagWithDeletedReport(null)}
          onDelete={async (details) => {
            const isDeleted = await deletion.remove(
              { id: flagWithDeletedReport.compatibilityReport.id, ...details },
              { canUndo: true },
            )
            if (!isDeleted) return
            setFlagWithDeletedReport(null)
            await refresh()
          }}
        />
      )}
    </AdminPage>
  )
}
