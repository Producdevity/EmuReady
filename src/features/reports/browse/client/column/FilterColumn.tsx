import { Search } from 'lucide-react'
import { type ReactNode, useState } from 'react'
import { Input, SegmentedTabs } from '@/components/ui'
import { getActiveGroups } from '@/features/reports/browse/client/filters/active-filters'
import { type FilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { MyDevicesDialog } from '@/features/reports/browse/client/my-devices/MyDevicesDialog'
import { type FilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { withoutOptions } from '@/features/reports/browse/shared/filter-edits'
import { MAX_SEARCH_LENGTH } from '@/features/reports/browse/shared/report-filters.schemas'
import { FilterSwitch } from './FilterSwitch'
import { HandheldRows } from './HandheldRows'
import { OptionFilterRow } from './OptionFilterRow'
import { PcRows } from './PcRows'
import { RatingFilter } from './RatingFilter'
import { SettingsRow } from './SettingsRow'

export interface FilterColumnProps {
  controls: ReportFilterControls
  summary: FilterSummary
  panels: FilterPanels
  searchLabel: string
  /** Leaves out filters that have one answer on the page, such as the system of one game. */
  hidesSystem?: boolean
  /** Switches of one list, above "Only my reports". */
  children?: ReactNode
}

export function FilterColumn(props: FilterColumnProps) {
  const { controls, summary, panels } = props
  const { filters, type } = controls
  const [isChoosingDevice, setIsChoosingDevice] = useState(false)
  const groups = getActiveGroups(filters, controls.names.selected)
  const rowProps = { controls, summary, panels, groups }

  return (
    <div className="grid gap-4">
      <SegmentedTabs
        tabs={[
          {
            id: 'handheld',
            label: 'Handheld',
            count: type === 'handheld' ? summary.matching : summary.otherMatching,
          },
          {
            id: 'pc',
            label: 'PC',
            count: type === 'pc' ? summary.matching : summary.otherMatching,
          },
        ]}
        activeTab={type}
        onTabChange={(next) => {
          if (next !== type) controls.switchType()
        }}
        className="grid w-full auto-cols-fr"
      />
      <Input
        type="search"
        aria-label={props.searchLabel}
        placeholder={props.searchLabel}
        value={filters.search}
        maxLength={MAX_SEARCH_LENGTH}
        onChange={(event) => controls.changeGradually({ ...filters, search: event.target.value })}
        onBlur={controls.finishChange}
        onKeyDown={(event) => {
          if (event.key === 'Enter') controls.finishChange()
        }}
        leftIcon={<Search className="size-5" />}
        autoComplete="off"
      />
      <RatingFilter controls={controls} summary={summary} />
      <section aria-label="Filters" className="inset-lines rounded-card bg-card-face shadow-raised">
        {type === 'handheld' ? (
          <HandheldRows {...rowProps} onChooseMyDevice={() => setIsChoosingDevice(true)} />
        ) : (
          <PcRows {...rowProps} />
        )}
        {!props.hidesSystem && (
          <OptionFilterRow
            {...rowProps}
            panel="systemIds"
            name="System"
            total={summary.optionTotals?.systemIds}
            isSet={filters.systemIds.length > 0}
            cleared={withoutOptions(filters, 'systemIds')}
            event="system"
          />
        )}
        <OptionFilterRow
          {...rowProps}
          panel="emulatorIds"
          name="Emulator"
          total={summary.optionTotals?.emulatorIds}
          isSet={filters.emulatorIds.length > 0}
          cleared={withoutOptions(filters, 'emulatorIds')}
          event="emulator"
        />
        <SettingsRow controls={controls} panels={panels} />
        {props.children}
        {controls.myDevices.isSignedIn && (
          <FilterSwitch
            label="Only my reports"
            checked={filters.onlyMine}
            onChange={(checked) =>
              controls.change(
                { ...filters, onlyMine: checked },
                { name: 'my_reports', labels: checked ? ['Only my reports'] : [] },
              )
            }
            className="min-h-14.5"
          />
        )}
      </section>
      <MyDevicesDialog
        myDevices={controls.myDevices}
        open={isChoosingDevice}
        onClose={(devices) => {
          setIsChoosingDevice(false)
          controls.showMyDevices(devices)
        }}
      />
    </div>
  )
}
