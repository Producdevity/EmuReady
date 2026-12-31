import { useState } from 'react'
import { countReports } from '@/features/reports/browse/client/filters/rating-totals'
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
import { type MyDevices } from '@/hooks/useMyDevices'
import { api } from '@/lib/api'
import { formatCountLabel } from '@/utils/text'
import { MyDeviceRow } from './MyDeviceRow'

const ALL_REPORTS = ReportFiltersSchema.parse({ type: 'handheld' })

interface Props {
  myDevices: MyDevices
}

export function MyDevicesPicker(props: Props) {
  const { myDevices } = props
  const [pinnedIds] = useState(myDevices.devices.map((device) => device.id))
  const [changing, setChanging] = useState<ReadonlyMap<string, boolean>>(new Map())
  const [search, setSearch] = useState('')
  const [brand, setBrand] = useState<string | null>(null)
  const optionsQuery = api.reportBrowse.options.useQuery({
    filters: ALL_REPORTS,
    filter: 'deviceIds',
  })
  const options = optionsQuery.data ?? []
  const sections = getOptionSections(options, { pinnedIds, mineIds: [] })
  const isSearching = search.trim() !== ''

  function isOwn(id: string) {
    return changing.get(id) ?? myDevices.devices.some((device) => device.id === id)
  }

  async function toggle({ id, name }: FilterOption) {
    const isAdded = !isOwn(id)
    setChanging((current) => new Map(current).set(id, isAdded))
    await Promise.allSettled([
      isAdded ? myDevices.add({ id, name }) : myDevices.remove({ id, name }),
    ])
    setChanging((current) => {
      const isChangedAgain = current.get(id) !== isAdded
      return isChangedAgain ? current : new Map([...current].filter(([other]) => other !== id))
    })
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
              isSelected={isOwn(option.id)}
              onToggle={() => void toggle(option)}
            />
          ))}
        </ul>
      </section>
    )
  }

  function renderBody() {
    if (optionsQuery.isLoadingError) {
      return <PanelError subject="Devices" onRetry={() => void optionsQuery.refetch()} />
    }
    if (optionsQuery.isPending) return <PanelSkeleton />
    if (isSearching) {
      const { withReports, withoutReports } = searchOptions(options, search)
      const found = [...withReports, ...withoutReports]
      return found.length === 0 ? (
        <p className="px-4 py-4 text-soft">{`No devices found for “${search.trim()}”.`}</p>
      ) : (
        renderSection(formatCountLabel('device', found.length), found)
      )
    }
    if (brand !== null) {
      const brandOptions = options.filter((option) => option.group === brand)
      return (
        <>
          <PanelBackButton label="All brands" onClick={() => setBrand(null)} />
          {renderSection(
            `${brand}, ${formatCountLabel('device', brandOptions.length)}`,
            brandOptions,
          )}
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
    <>
      {options.length > 0 && (
        <div className="shrink-0 px-4 pb-3">
          <PanelSearch label="Search devices" value={search} onChange={setSearch} />
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain scrollbar-native-thin pb-3">
        {renderBody()}
      </div>
    </>
  )
}
