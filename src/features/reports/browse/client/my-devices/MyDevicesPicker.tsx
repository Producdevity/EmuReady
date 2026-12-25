import { X } from 'lucide-react'
import { useState } from 'react'
import {
  Button,
  DialogClose,
  dialogCloseClassName,
  DialogDescription,
  DialogSurface,
  DialogTitle,
} from '@/components/ui'
import { dialogPanelClassName } from '@/components/ui/Dialog/dialog-classes'
import { countText } from '@/features/reports/browse/client/filters/filter-text'
import { countReports } from '@/features/reports/browse/client/filters/rating-totals'
import { type MyDevices } from '@/features/reports/browse/client/hardware/useMyDevices'
import {
  getOptionSections,
  searchOptions,
} from '@/features/reports/browse/client/panels/option-sections'
import { OptionGroupList } from '@/features/reports/browse/client/panels/OptionGroupList'
import { panelHeadingClassName } from '@/features/reports/browse/client/panels/panel-classes'
import { PanelBackButton } from '@/features/reports/browse/client/panels/PanelBackButton'
import { PanelError } from '@/features/reports/browse/client/panels/PanelError'
import { PanelSearch } from '@/features/reports/browse/client/panels/PanelSearch'
import { PanelSkeleton } from '@/features/reports/browse/client/panels/PanelSkeleton'
import { type FilterOption } from '@/features/reports/browse/shared/report-browse.schemas'
import { ReportFiltersSchema } from '@/features/reports/browse/shared/report-filters.schemas'
import { api } from '@/lib/api'
import { cn } from '@/lib/utils'
import { MyDeviceRow } from './MyDeviceRow'

const ALL_REPORTS = ReportFiltersSchema.parse({ type: 'handheld' })
const SEARCH_RESULTS = 60

interface Props {
  myDevices: MyDevices
}

export function MyDevicesPicker(props: Props) {
  const { myDevices } = props
  const [chosen, setChosen] = useState(myDevices.devices)
  const [pinnedIds] = useState(chosen.map((device) => device.id))
  const [search, setSearch] = useState('')
  const [brand, setBrand] = useState<string | null>(null)
  const optionsQuery = api.reportBrowse.options.useQuery({
    filters: ALL_REPORTS,
    filter: 'deviceIds',
  })
  const options = optionsQuery.data ?? []
  const sections = getOptionSections(options, { pinnedIds, mineIds: [] })
  const isSearching = search.trim() !== ''

  function toggle(option: FilterOption) {
    const isChosen = chosen.some((device) => device.id === option.id)
    const next = isChosen
      ? chosen.filter((device) => device.id !== option.id)
      : [...chosen, { id: option.id, name: option.name }]
    setChosen(next)
    myDevices.save(next).catch(() => setChosen(chosen))
  }

  function renderSection(title: string, sectionOptions: FilterOption[]) {
    if (sectionOptions.length === 0) return null
    return (
      <section aria-label={title}>
        <h3 className={panelHeadingClassName}>{title}</h3>
        <ul>
          {sectionOptions.map((option) => (
            <MyDeviceRow
              key={option.id}
              name={option.name}
              detail={option.detail}
              reportCount={countReports(option.ratings)}
              isSelected={chosen.some((device) => device.id === option.id)}
              onToggle={() => toggle(option)}
            />
          ))}
        </ul>
      </section>
    )
  }

  function renderBody() {
    if (optionsQuery.isError) {
      return <PanelError subject="Devices" onRetry={() => void optionsQuery.refetch()} />
    }
    if (optionsQuery.isPending) return <PanelSkeleton />
    if (isSearching) {
      const { withReports, withoutReports } = searchOptions(options, search, SEARCH_RESULTS)
      const found = [...withReports, ...withoutReports]
      return found.length === 0 ? (
        <p className="px-4 py-4 text-soft desk:px-5">{`No devices found for “${search.trim()}”.`}</p>
      ) : (
        renderSection(countText('device', found.length), found)
      )
    }
    if (brand !== null) {
      const brandOptions = options.filter((option) => option.group === brand)
      return (
        <>
          <PanelBackButton label="All brands" onClick={() => setBrand(null)} />
          {renderSection(`${brand}, ${countText('device', brandOptions.length)}`, brandOptions)}
        </>
      )
    }
    return (
      <>
        {renderSection('Selected', sections.pinned)}
        {renderSection('Most reports', sections.rest)}
        {sections.groups.length > 0 && (
          <OptionGroupList title="Brands" groups={sections.groups} onOpen={setBrand} />
        )}
      </>
    )
  }

  return (
    <DialogSurface
      className={cn(dialogPanelClassName, 'flex h-190 max-w-155 flex-col overflow-hidden')}
    >
      <header className="grid shrink-0 gap-3.5 px-4 pt-4 pb-3 desk:px-5">
        <div>
          <div className="flex items-center justify-between gap-3">
            <DialogTitle>My devices</DialogTitle>
            <DialogClose aria-label="Close" className={dialogCloseClassName}>
              <X aria-hidden />
            </DialogClose>
          </div>
          <DialogDescription>
            {myDevices.isSignedIn
              ? 'Saved in your account.'
              : 'Saved in this browser. Sign in to use them on other devices.'}
          </DialogDescription>
        </div>
        {options.length > 0 && (
          <PanelSearch
            label={`Search ${countText('device', options.length)}`}
            value={search}
            onChange={setSearch}
          />
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-native-thin pb-3">
        {renderBody()}
      </div>
      <footer className="shrink-0 border-t px-4 py-3.5 desk:px-5">
        <DialogClose asChild>
          <Button isFullWidth>Done</Button>
        </DialogClose>
      </footer>
    </DialogSurface>
  )
}
