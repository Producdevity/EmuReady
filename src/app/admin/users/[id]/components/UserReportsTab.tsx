import { useState } from 'react'
import { AdminListView, AdminToolbar } from '@/components/admin'
import { Autocomplete, FilterSelect, List, SegmentedTabs } from '@/components/ui'
import { useAdminTable } from '@/hooks/admin'
import { api } from '@/lib/api'
import { type ListingType } from '@/schemas/common'
import { type RouterOutput } from '@/types/trpc'
import { brandedName, graphicsLabel } from '@/utils/hardware-label'
import { toEmulatorOption } from '@/utils/options'
import { UserReportRow } from './UserReportRow'

const PAGE_SIZE = 12

type User = NonNullable<RouterOutput['users']['getUserById']>

function toRows(user: User, reportType: ListingType) {
  if (reportType === 'pc') {
    return user.pcListings.items.map(({ cpu, gpu, ...report }) => ({
      report,
      hardware: `${brandedName(cpu)}, ${graphicsLabel(gpu)}`,
    }))
  }
  return user.listings.items.map(({ device, ...report }) => ({
    report,
    hardware: brandedName(device),
  }))
}

interface Props {
  userId: string
}

export function UserReportsTab(props: Props) {
  const [reportType, setReportType] = useState<ListingType>('handheld')
  const [device, setDevice] = useState('')
  const [emulator, setEmulator] = useState('')
  const table = useAdminTable({ sortFields: [], defaultLimit: PAGE_SIZE, enableUrlState: false })
  const search = table.debouncedSearch || undefined
  const isPc = reportType === 'pc'
  const query = api.users.getUserById.useQuery(
    {
      userId: props.userId,
      ...(isPc
        ? {
            pcListingsPage: table.page,
            pcListingsLimit: PAGE_SIZE,
            pcListingsSearch: search,
            pcListingsEmulator: emulator || undefined,
          }
        : {
            listingsPage: table.page,
            listingsLimit: PAGE_SIZE,
            listingsSearch: search,
            listingsDevice: device || undefined,
            listingsEmulator: emulator || undefined,
          }),
    },
    { placeholderData: (previous) => previous },
  )
  const user = query.data
  const rows = user && toRows(user, reportType)
  const isFiltered = Boolean(search || emulator || (!isPc && device))

  function changeType(next: ListingType) {
    setReportType(next)
    setEmulator('')
    table.resetFilters()
  }

  return (
    <>
      <AdminToolbar
        search={{
          value: table.search,
          onChange: table.setSearch,
          label: isPc ? 'Search game, emulator, CPU or GPU' : 'Search game, device or emulator',
        }}
      >
        <SegmentedTabs
          tabs={[
            { id: 'handheld', label: 'Handheld', count: user?._count.listings },
            { id: 'pc', label: 'PC', count: user?._count.pcListings },
          ]}
          activeTab={reportType}
          onTabChange={changeType}
        />
        {user && (
          <>
            {!isPc && (
              <FilterSelect
                label="Device"
                options={[
                  { value: '', label: 'All' },
                  ...user.filterOptions.devices.map(({ id, label }) => ({ value: id, label })),
                ]}
                value={device}
                onChange={(value) => {
                  setDevice(value)
                  table.setPage(1)
                }}
              />
            )}
            <Autocomplete
              aria-label="Emulator"
              value={emulator}
              onChange={(value) => {
                setEmulator(value ?? '')
                table.setPage(1)
              }}
              options={(isPc ? user.filterOptions.pcEmulators : user.filterOptions.emulators).map(
                (name) =>
                  toEmulatorOption({
                    id: name,
                    name,
                    logo: user.filterOptions.emulatorLogos[name] ?? null,
                  }),
              )}
              placeholder="All emulators"
              searchPlaceholder="Search emulators"
              className="w-full sm:w-56"
            />
          </>
        )}
      </AdminToolbar>
      <AdminListView
        rows={rows}
        query={query}
        pagination={isPc ? user?.pcListings.pagination : user?.listings.pagination}
        onPageChange={table.setPage}
        empty={
          isFiltered
            ? { title: 'No reports found', detail: 'Try another search or filter.' }
            : { title: isPc ? 'No PC Reports yet' : 'No Handheld Reports yet' }
        }
      >
        {(reports) => (
          <List surface="flat">
            {reports.map(({ report, hardware }) => (
              <UserReportRow
                key={report.id}
                type={reportType}
                report={report}
                hardware={hardware}
                status={report.status}
              />
            ))}
          </List>
        )}
      </AdminListView>
    </>
  )
}
