import { PanelLeftClose } from 'lucide-react'
import { type ReactNode, useRef, useState } from 'react'
import { Button } from '@/components/ui'
import { getActiveGroups } from '@/features/reports/browse/client/filters/active-filters'
import { type FilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { MyDevicesDialog } from '@/features/reports/browse/client/my-devices/MyDevicesDialog'
import { type FilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { withoutOptions } from '@/features/reports/browse/shared/filter-edits'
import { useArrowFocus } from '@/hooks/useArrowFocus'
import { FilterSwitch } from './FilterSwitch'
import { HandheldRows } from './HandheldRows'
import { OptionFilterRow } from './OptionFilterRow'
import { PcRows } from './PcRows'
import { RatingFilter } from './RatingFilter'
import { ReportTypeTabs } from './ReportTypeTabs'
import { SettingsRow } from './SettingsRow'

export interface FilterColumnProps {
  controls: ReportFilterControls
  summary: FilterSummary
  panels: FilterPanels
  /** On a phone. A wide screen has it beside the results. */
  search?: ReactNode
  /** Leaves out filters that have one answer on the page, such as the system of one game. */
  hidesSystem?: boolean
  /** Hides the column on a wide screen. */
  onHide?: () => void
  /** Switches of one list, above "Only my reports". */
  children?: ReactNode
}

export function FilterColumn(props: FilterColumnProps) {
  const { controls, summary, panels } = props
  const { filters, type } = controls
  const rowsRef = useRef<HTMLElement>(null)
  useArrowFocus(rowsRef, 'button')
  const [isChoosingDevice, setIsChoosingDevice] = useState(false)
  const groups = getActiveGroups(filters, controls.names.selected)
  const rowProps = { controls, summary, panels, groups }

  return (
    <div className="grid gap-4">
      <div className="flex items-center gap-2 *:first:flex-1">
        <ReportTypeTabs controls={controls} summary={summary} />
        {props.onHide && (
          <Button
            variant="ghost"
            size="icon"
            icon={PanelLeftClose}
            aria-label="Hide filters"
            title="Hide filters"
            onClick={props.onHide}
            className="-mr-1.5 shrink-0"
          />
        )}
      </div>
      {props.search}
      <RatingFilter controls={controls} summary={summary} />
      <section
        ref={rowsRef}
        aria-label="Filters"
        className="inset-lines rounded-card bg-card-face shadow-raised"
      >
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
