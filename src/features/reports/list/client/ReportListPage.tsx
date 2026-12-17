'use client'

import { useUser } from '@clerk/nextjs'
import { CheckCircle, Clock, CpuIcon, GamepadIcon, XCircle } from 'lucide-react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { type ComponentProps, type MouseEvent, type ReactNode, useState } from 'react'
import CommunitySupportBanner from '@/components/banners/CommunitySupportBanner'
import { EmulatorIcon, SystemIcon } from '@/components/icons'
import {
  BannedUserBadge,
  Button,
  ColumnVisibilityControl,
  DisplayToggleButton,
  EditButton,
  ListingVerificationBadge,
  LocalizedDate,
  MobileColumnVisibilityControl,
  PageSizeSelector,
  Pagination,
  PerformanceBadge,
  SortableHeader,
  SuccessRateBar,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  VerifiedDeveloperBadge,
  ViewButton,
} from '@/components/ui'
import storageKeys from '@/data/storageKeys'
import {
  type ColumnDefinition,
  useColumnVisibility,
  useEmulatorLogos,
  useLocalStorage,
} from '@/hooks'
import { useSearchTracking } from '@/hooks/useSearchTracking'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { type ListingType } from '@/schemas/common'
import { BooleanPreferenceSchema } from '@/schemas/preferences'
import { type RouterInput } from '@/types/trpc'
import {
  isAnchorNavigationTarget,
  openInNewTab,
  shouldOpenInNewTab,
} from '@/utils/navigation-events'
import { hasPermission, PERMISSIONS, roleIncludesRole } from '@/utils/permission-system'
import { truncateText } from '@/utils/text'
import { ApprovalStatus, Role } from '@orm'
import { MobileFiltersFab } from './filters/MobileFiltersFab'
import { MobileFilterSheet } from './filters/MobileFilterSheet'
import { type ReportHardwareFilters } from './filters/report-filters.types'
import { ReportFilterFields } from './filters/ReportFilterFields'
import { createReportFilterHandlers } from './filters/reportFilterHandlers'
import { ReportFilterSidebar } from './filters/ReportFilterSidebar'
import { reportActiveFilterItems, reportFilterBadges } from './filters/reportFilterSummary'
import { ReportTableSkeleton } from './ReportTableSkeleton'
import { type ReportListState } from './state/useReportListState'

const KIND = {
  handheld: {
    title: 'Handheld Reports',
    newHref: '/listings/new',
    addLabel: 'Add Report',
    reportHref: (id: string) => `/listings/${id}`,
    editHref: (id: string) => `/admin/listings/${id}/edit`,
    searchPlaceholder: 'Search games, devices, emulators...',
    searchLocation: 'handheld_reports',
    columnStorageKey: storageKeys.columnVisibility.listings,
  },
  pc: {
    title: 'PC Reports',
    newHref: '/pc-listings/new',
    addLabel: 'Add PC Report',
    reportHref: (id: string) => `/pc-listings/${id}`,
    editHref: (id: string) => `/admin/pc-listings/${id}/edit`,
    searchPlaceholder: 'Search games, CPUs, GPUs, emulators...',
    searchLocation: 'pc_reports',
    columnStorageKey: storageKeys.columnVisibility.pcListings,
  },
} as const

export interface ListedReport {
  id: string
  status: ApprovalStatus
  createdAt: Date
  successRate: number
  userVote: boolean | null
  isVerifiedDeveloper: boolean
  developerVerifications: ComponentProps<typeof ListingVerificationBadge>['verifications']
  _count: { votes: number }
  game: { title: string; system: { name: string; key: string | null } | null }
  emulator: { name: string; logo: string | null } | null
  performance: { rank: number; label: string; description: string | null } | null
  author: { id: string; name: string | null } | null
}

export interface ReportListColumn<TReport> {
  key: string
  label: string
  sortField?: string
  defaultVisible?: boolean
  render: (report: TReport) => ReactNode
}

interface Props<TReport extends ListedReport, TSortField extends string> {
  reportType: ListingType
  state: ReportListState<TSortField>
  reports: TReport[] | undefined
  pagination: { pages: number; total: number; limit: number } | undefined
  isPending: boolean
  isFetching: boolean
  isError: boolean
  emulatorFilter: RouterInput['emulators']['get']
  hiddenSystemKeys?: readonly string[]
  hardwareColumns: ReportListColumn<TReport>[]
  hardwareFilters: ReportHardwareFilters
  renderBookmark: (report: TReport) => ReactNode
}

function reportColumns<TReport>(hardware: ReportListColumn<TReport>[]): ColumnDefinition[] {
  return [
    { key: 'game', label: 'Game', defaultVisible: true },
    { key: 'system', label: 'System', defaultVisible: true },
    ...hardware.map((column) => ({
      key: column.key,
      label: column.label,
      defaultVisible: column.defaultVisible ?? true,
    })),
    { key: 'emulator', label: 'Emulator', defaultVisible: true },
    { key: 'performance', label: 'Performance', defaultVisible: true },
    { key: 'successRate', label: 'Verified', defaultVisible: true },
    { key: 'author', label: 'Author', defaultVisible: true },
    { key: 'posted', label: 'Posted', defaultVisible: false },
    { key: 'actions', label: 'Actions', alwaysVisible: true },
  ]
}

export function ReportListPage<TReport extends ListedReport, TSortField extends string>(
  props: Props<TReport, TSortField>,
) {
  const kind = KIND[props.reportType]
  const router = useRouter()
  const user = useUser()
  const [isMobileSheetOpen, setIsMobileSheetOpen] = useState(false)
  const [isFiltersCollapsed, setIsFiltersCollapsed] = useState(false)
  const [showSystemIcons, setShowSystemIcons, isSystemIconsHydrated] = useLocalStorage(
    storageKeys.showSystemIcons,
    true,
    BooleanPreferenceSchema,
  )
  const emulatorLogos = useEmulatorLogos()
  const columns = reportColumns(props.hardwareColumns)
  const columnVisibility = useColumnVisibility(columns, { storageKey: kind.columnStorageKey })
  const trackSearch = useSearchTracking(kind.searchLocation)

  const userQuery = api.users.me.useQuery(undefined, { enabled: user.isSignedIn === true })
  const systemsQuery = api.systems.get.useQuery()
  const emulatorsQuery = api.emulators.get.useQuery(props.emulatorFilter)
  const performanceScalesQuery = api.performanceScales.get.useQuery()

  const hiddenSystemKeys = props.hiddenSystemKeys ?? []
  const systems = (systemsQuery.data ?? []).filter(
    (system) => system.key === null || !hiddenSystemKeys.includes(system.key),
  )
  const emulators = emulatorsQuery.data?.emulators ?? []
  const performanceScales = performanceScalesQuery.data ?? []
  const canEdit = hasPermission(userQuery.data?.permissions, PERMISSIONS.EDIT_ANY_LISTING)
  const isModerator = userQuery.data ? roleIncludesRole(userQuery.data.role, Role.MODERATOR) : false

  const state = props.state
  const handlers = createReportFilterHandlers({
    reportType: props.reportType,
    systems,
    emulators,
    performanceScales,
    onSystemChange: state.setSystemIds,
    onEmulatorChange: state.setEmulatorIds,
    onPerformanceChange: state.setPerformanceIds,
    onClearAll: () => {
      state.clearFilters()
      props.hardwareFilters.clear()
    },
  })
  const badges = reportFilterBadges(state, props.hardwareFilters)
  const activeItems = reportActiveFilterItems(state, props.hardwareFilters)
  const activeCount = badges.reduce((sum, badge) => sum + badge.count, 0)

  function changeSearch(value: string) {
    state.setSearch(value)
    trackSearch(value)
  }

  function toggleMyReports() {
    const enabled = !state.myListings
    state.setMyListings(enabled)
    trackEvent('filter_change', {
      report_type: props.reportType,
      filter_name: 'my_reports',
      filter_action: enabled ? 'set' : 'clear',
    })
  }

  function openReport(href: string, event: MouseEvent<HTMLTableRowElement>) {
    if (isAnchorNavigationTarget(event) || isButtonTarget(event)) return
    if (shouldOpenInNewTab(event)) {
      event.preventDefault()
      openInNewTab(href)
      return
    }
    if (event.type === 'click') router.push(href)
  }

  const filterFields = (
    <>
      <ReportFilterFields
        searchTerm={state.searchInput}
        searchPlaceholder={kind.searchPlaceholder}
        onSearchChange={changeSearch}
        systemIds={state.systemIds}
        systems={systems}
        onSystemChange={handlers.handleSystemChange}
        hardware={props.hardwareFilters.fields}
        emulatorIds={state.emulatorIds}
        emulators={emulators}
        onEmulatorChange={handlers.handleEmulatorChange}
        performanceIds={state.performanceIds}
        performanceScales={performanceScales}
        onPerformanceChange={handlers.handlePerformanceChange}
      />
      {props.hardwareFilters.notices}
    </>
  )

  if (props.isError) {
    return <div className="p-8 text-center text-red-500">Failed to load {kind.title}.</div>
  }

  function sortHeader(label: string, field: string) {
    return (
      <SortableHeader
        label={label}
        field={field}
        currentSortField={state.sortField}
        currentSortDirection={state.sortDirection}
        onSort={state.handleSort}
      />
    )
  }

  const visible = columnVisibility.isColumnVisible

  return (
    <main className="bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900">
      <div className="lg:flex">
        <div className="hidden lg:block">
          <ReportFilterSidebar
            isCollapsed={isFiltersCollapsed}
            onToggleCollapse={() => setIsFiltersCollapsed((collapsed) => !collapsed)}
            badges={badges}
            activeItems={activeItems}
            onClearAll={handlers.handleClearAll}
          >
            {filterFields}
          </ReportFilterSidebar>
        </div>

        {isMobileSheetOpen && (
          <MobileFilterSheet title="Filters" onClose={() => setIsMobileSheetOpen(false)}>
            {filterFields}
          </MobileFilterSheet>
        )}

        <section className="flex-1 overflow-x-auto py-4 px-2 md:px-4 lg:py-6 lg:pl-8">
          <div className="hidden lg:flex lg:justify-between lg:items-center mb-6 lg:mb-8">
            <h1 className="text-2xl lg:text-3xl font-extrabold text-gray-900 dark:text-white tracking-tight">
              {kind.title}
            </h1>

            <div className="flex items-center gap-3">
              {userQuery.data && (
                <Button
                  variant={state.myListings ? 'primary' : 'outline'}
                  size="sm"
                  onClick={toggleMyReports}
                >
                  {state.myListings ? 'All Reports' : 'My Reports'}
                </Button>
              )}
              <Button asChild size="sm" variant="fancy">
                <Link href={kind.newHref}>{kind.addLabel}</Link>
              </Button>
              <div className="flex items-center gap-2">
                <DisplayToggleButton
                  showLogos={showSystemIcons}
                  onToggle={() => setShowSystemIcons(!showSystemIcons)}
                  isHydrated={isSystemIconsHydrated}
                  logoLabel="System Icons"
                  nameLabel="System Names"
                />
                <DisplayToggleButton
                  showLogos={emulatorLogos.showEmulatorLogos}
                  onToggle={emulatorLogos.toggleEmulatorLogos}
                  isHydrated={emulatorLogos.isHydrated}
                  logoLabel="Emulator Logos"
                  nameLabel="Emulator Names"
                />
              </div>
              <ColumnVisibilityControl columns={columns} columnVisibility={columnVisibility} />
            </div>
          </div>

          <div className="flex lg:hidden items-center justify-between mb-4">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">{kind.title}</h1>

            <div className="flex items-center gap-2">
              {userQuery.data && (
                <Button
                  variant={state.myListings ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={toggleMyReports}
                  className="px-3 py-1.5 text-xs"
                >
                  {state.myListings ? 'All' : 'My'} Reports
                </Button>
              )}
              <Button asChild variant="fancy" size="sm" className="px-3 py-1.5 text-xs">
                <Link href={kind.newHref}>Add</Link>
              </Button>

              <div className="flex items-center">
                <button
                  type="button"
                  onClick={() => setShowSystemIcons(!showSystemIcons)}
                  className="p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
                  aria-pressed={showSystemIcons}
                  aria-label={showSystemIcons ? 'Show System Names' : 'Show System Icons'}
                  title={showSystemIcons ? 'Show System Names' : 'Show System Icons'}
                >
                  <CpuIcon
                    className={cn(
                      'w-4 h-4',
                      showSystemIcons ? 'text-blue-600 dark:text-blue-400' : '',
                    )}
                  />
                </button>
                <button
                  type="button"
                  onClick={emulatorLogos.toggleEmulatorLogos}
                  className="p-1.5 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 rounded transition-colors"
                  aria-pressed={emulatorLogos.showEmulatorLogos}
                  aria-label={
                    emulatorLogos.showEmulatorLogos ? 'Show Emulator Names' : 'Show Emulator Logos'
                  }
                  title={
                    emulatorLogos.showEmulatorLogos ? 'Show Emulator Names' : 'Show Emulator Logos'
                  }
                >
                  <GamepadIcon
                    className={cn(
                      'w-4 h-4',
                      emulatorLogos.showEmulatorLogos ? 'text-blue-600 dark:text-blue-400' : '',
                    )}
                  />
                </button>
                <MobileColumnVisibilityControl
                  columns={columns}
                  columnVisibility={columnVisibility}
                />
              </div>
            </div>
          </div>

          <CommunitySupportBanner variant="list" />

          <div className="overflow-x-auto rounded-2xl shadow-xl bg-white/90 dark:bg-gray-900/90">
            <table className="table-auto lg:table-fixed min-w-full divide-y divide-gray-200 dark:divide-gray-800 rounded-2xl">
              <thead className="bg-gradient-to-r from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-800 dark:via-gray-900 dark:to-gray-800">
                <tr>
                  {visible('game') && sortHeader('Game', 'game.title')}
                  {visible('system') && sortHeader('System', 'game.system.name')}
                  {props.hardwareColumns.map((column) =>
                    !visible(column.key) ? null : column.sortField ? (
                      <SortableHeader
                        key={column.key}
                        label={column.label}
                        field={column.sortField}
                        currentSortField={state.sortField}
                        currentSortDirection={state.sortDirection}
                        onSort={state.handleSort}
                      />
                    ) : (
                      <th
                        key={column.key}
                        className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase"
                      >
                        {column.label}
                      </th>
                    ),
                  )}
                  {visible('emulator') && sortHeader('Emulator', 'emulator.name')}
                  {visible('performance') && sortHeader('Performance', 'performance.rank')}
                  {visible('successRate') && sortHeader('Verified', 'successRate')}
                  {visible('author') && sortHeader('Author', 'author.name')}
                  {visible('posted') && sortHeader('Posted', 'createdAt')}
                  {visible('actions') && (
                    <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 dark:text-gray-300 uppercase">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              {props.isPending && !props.reports ? (
                <ReportTableSkeleton
                  rowCount={state.limit}
                  visibleColumns={columns
                    .filter((column) => visible(column.key))
                    .map((column) => column.key)}
                />
              ) : (
                <tbody
                  className={cn(
                    'divide-y divide-gray-200 dark:divide-gray-700 transition-opacity duration-200',
                    props.isFetching && 'opacity-50',
                  )}
                >
                  {props.reports?.map((report) => {
                    const reportHref = kind.reportHref(report.id)

                    return (
                      <tr
                        key={report.id}
                        className="hover:bg-gray-50 dark:hover:bg-gray-700 cursor-pointer transition-colors"
                        onClick={(event) => openReport(reportHref, event)}
                        onAuxClick={(event) => openReport(reportHref, event)}
                      >
                        {visible('game') && (
                          <td className="px-4 py-2 font-medium text-gray-900 dark:text-gray-100">
                            <div className="flex items-center gap-2">
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <Link
                                    href={reportHref}
                                    className="hover:text-blue-600 dark:hover:text-blue-400"
                                  >
                                    {truncateText(report.game.title, 30)}
                                  </Link>
                                </TooltipTrigger>
                                <TooltipContent side="top">{report.game.title}</TooltipContent>
                              </Tooltip>

                              {report.status === ApprovalStatus.PENDING && (
                                <Tooltip>
                                  <TooltipTrigger>
                                    <Clock
                                      className="w-4 h-4 text-amber-600 dark:text-amber-400"
                                      aria-label="Under Review"
                                    />
                                  </TooltipTrigger>
                                  <TooltipContent>Under Review</TooltipContent>
                                </Tooltip>
                              )}

                              <BannedUserBadge
                                author={report.author}
                                canView={isModerator}
                                label="BANNED"
                                tooltip="This user has been banned"
                              />

                              {report.developerVerifications.length > 0 && (
                                <ListingVerificationBadge
                                  verifications={report.developerVerifications}
                                  size="sm"
                                  showTooltip
                                />
                              )}
                            </div>
                          </td>
                        )}
                        {visible('system') && (
                          <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                            {isSystemIconsHydrated && showSystemIcons && report.game.system?.key ? (
                              <SystemIcon
                                name={report.game.system.name}
                                systemKey={report.game.system.key}
                                size="sm"
                              />
                            ) : (
                              (report.game.system?.name ?? 'Unknown')
                            )}
                          </td>
                        )}
                        {props.hardwareColumns.map(
                          (column) =>
                            visible(column.key) && (
                              <td
                                key={column.key}
                                className="px-4 py-2 text-gray-700 dark:text-gray-300"
                              >
                                {column.render(report)}
                              </td>
                            ),
                        )}
                        {visible('emulator') && (
                          <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                            <div className="flex items-center gap-2">
                              {report.emulator ? (
                                <EmulatorIcon
                                  name={report.emulator.name}
                                  logo={report.emulator.logo}
                                  showLogo={
                                    emulatorLogos.isHydrated && emulatorLogos.showEmulatorLogos
                                  }
                                  size="sm"
                                />
                              ) : (
                                <span>N/A</span>
                              )}
                              {report.isVerifiedDeveloper && <VerifiedDeveloperBadge size="sm" />}
                            </div>
                          </td>
                        )}
                        {visible('performance') && (
                          <td className="px-4 py-2">
                            <PerformanceBadge
                              rank={report.performance?.rank ?? 8}
                              label={report.performance?.label ?? 'N/A'}
                              description={report.performance?.description}
                            />
                          </td>
                        )}
                        {visible('successRate') && (
                          <td className="px-4 py-2">
                            <div className="flex items-center gap-2">
                              <SuccessRateBar
                                rate={report.successRate * 100}
                                voteCount={report._count.votes}
                              />
                              <ViewerVote vote={report.userVote} />
                            </div>
                          </td>
                        )}
                        {visible('author') && (
                          <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                            {report.author ? (
                              <Link
                                href={`/users/${report.author.id}`}
                                className="text-blue-600 dark:text-indigo-400 hover:underline"
                              >
                                {report.author.name ?? 'Anonymous'}
                              </Link>
                            ) : (
                              <span>Anonymous</span>
                            )}
                          </td>
                        )}
                        {visible('posted') && (
                          <td className="px-4 py-2 text-gray-700 dark:text-gray-300">
                            <LocalizedDate date={report.createdAt} format="timeAgo" />
                          </td>
                        )}
                        {visible('actions') && (
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {report.status === ApprovalStatus.APPROVED &&
                                props.renderBookmark(report)}
                              {canEdit && (
                                <EditButton
                                  href={kind.editHref(report.id)}
                                  title="Edit Compatibility Report"
                                />
                              )}
                              <ViewButton href={reportHref} title="View Compatibility Report" />
                            </div>
                          </td>
                        )}
                      </tr>
                    )
                  })}
                </tbody>
              )}
            </table>

            {!props.isPending && props.reports?.length === 0 && (
              <p className="py-12 text-center text-xl text-gray-500 dark:text-gray-400">
                No reports found matching the criteria.
              </p>
            )}
          </div>

          {props.pagination && (
            <Pagination
              page={state.page}
              totalPages={props.pagination.pages}
              totalItems={props.pagination.total}
              itemsPerPage={props.pagination.limit}
              onPageChange={state.setPage}
              pageSizeSelector={
                <PageSizeSelector
                  value={state.limit}
                  onChange={state.setLimit}
                  disabled={props.isFetching}
                />
              }
            />
          )}
        </section>
      </div>

      <MobileFiltersFab
        ariaLabel="Open Filters"
        onClick={() => setIsMobileSheetOpen(true)}
        activeCount={activeCount}
      />
    </main>
  )
}

function isButtonTarget(event: MouseEvent) {
  return event.target instanceof Element && event.target.closest('button') !== null
}

function ViewerVote(props: { vote: boolean | null }) {
  if (props.vote === null) return null
  const label = props.vote ? 'You confirmed this report' : 'You marked this report as inaccurate'
  const Icon = props.vote ? CheckCircle : XCircle

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="relative">
          <Icon
            aria-hidden
            className={cn(
              'h-4 w-4 shrink-0',
              props.vote ? 'text-green-600 dark:text-green-400' : 'text-red-600 dark:text-red-400',
            )}
          />
          <span className="sr-only">{label}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  )
}
