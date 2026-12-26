import { X } from 'lucide-react'
import { useState } from 'react'
import {
  DialogClose,
  dialogCloseClassName,
  DialogDescription,
  DialogSurface,
  DialogTitle,
} from '@/components/ui'
import { dialogPanelClassName } from '@/components/ui/Dialog/dialog-classes'
import { searchOptions } from '@/features/reports/browse/client/panels/option-sections'
import { PanelError } from '@/features/reports/browse/client/panels/PanelError'
import { PanelSearch } from '@/features/reports/browse/client/panels/PanelSearch'
import { PanelSkeleton } from '@/features/reports/browse/client/panels/PanelSkeleton'
import { ReportFiltersSchema } from '@/features/reports/browse/shared/report-filters.schemas'
import { useMyDevices } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { CompareOptions } from './CompareOptions'

const ALL_REPORTS = ReportFiltersSchema.parse({ type: 'handheld' })
const SHOWN = 40

interface Props {
  /** The device of the page. */
  deviceId: string
  onPick: (deviceId: string) => void
}

export function ComparePicker(props: Props) {
  const [search, setSearch] = useState('')
  const { devices } = useMyDevices()
  const optionsQuery = api.reportBrowse.options.useQuery({
    filters: ALL_REPORTS,
    filter: 'deviceIds',
  })
  const options = optionsQuery.data?.filter((option) => option.id !== props.deviceId) ?? []
  const isSearching = search.trim() !== ''
  const { withReports } = searchOptions(options, search)
  const own = isSearching
    ? []
    : withReports.filter((option) => devices.some((device) => device.id === option.id))
  const others = withReports.filter((option) => !own.includes(option)).slice(0, SHOWN)

  return (
    <DialogSurface
      className={cn(dialogPanelClassName, 'flex h-190 max-w-155 flex-col overflow-hidden')}
    >
      <header className="grid grid-cols-1 shrink-0 gap-3.5 px-4 pt-4 pb-3 desk:px-5">
        <div className="flex items-center justify-between gap-3">
          <DialogTitle>Compare with</DialogTitle>
          <DialogClose aria-label="Close" className={dialogCloseClassName}>
            <X aria-hidden />
          </DialogClose>
        </div>
        <DialogDescription className="sr-only">
          Devices with reports, the most reported first.
        </DialogDescription>
        <PanelSearch label="Search devices" value={search} onChange={setSearch} />
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-native-thin pb-3">
        {optionsQuery.isLoadingError ? (
          <PanelError subject="Devices" onRetry={() => void optionsQuery.refetch()} />
        ) : optionsQuery.isPending ? (
          <PanelSkeleton />
        ) : withReports.length === 0 ? (
          <p className="px-4 py-4 text-soft desk:px-5">
            {`No device with reports found for “${search.trim()}”.`}
          </p>
        ) : (
          <>
            <CompareOptions title="My devices" options={own} onPick={props.onPick} />
            <CompareOptions
              title={isSearching ? 'Devices' : 'Most reported'}
              options={others}
              onPick={props.onPick}
            />
          </>
        )}
      </div>
    </DialogSurface>
  )
}
