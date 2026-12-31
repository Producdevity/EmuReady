import { ChevronRight } from 'lucide-react'
import { type RefObject } from 'react'
import { Button, Skeleton } from '@/components/ui'
import { type ActiveGroup } from '@/features/reports/browse/client/filters/active-filters'
import { type FilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { getDeviceNames } from '@/features/reports/browse/client/hardware/device-names'
import { type FilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { withoutOptions } from '@/features/reports/browse/shared/filter-edits'
import { FilterSwitch } from './FilterSwitch'
import { OptionFilterRow } from './OptionFilterRow'

interface Props {
  controls: ReportFilterControls
  summary: FilterSummary
  panels: FilterPanels
  groups: ActiveGroup[]
  onChooseDevices: () => void
  onEditDevices: () => void
  /** The button that opens the device window. There is only one at a time. */
  devicesButtonRef: RefObject<HTMLButtonElement | null>
}

export function HandheldRows(props: Props) {
  const { controls, summary } = props
  const { filters, myDevices, isMineOn } = controls
  if (filters.type !== 'handheld') return null

  const { sameChip } = summary
  const hasOtherDevices =
    filters.deviceIds.length > myDevices.devices.length || filters.socIds.length > 0
  const hasDevice = filters.deviceIds.length > 0

  return (
    <>
      <OptionFilterRow
        {...props}
        panel="hardware"
        name="Device or chip"
        total={summary.optionTotals?.deviceIds}
        isSet={filters.deviceIds.length + filters.socIds.length > 0}
        cleared={withoutOptions(filters, 'deviceIds')}
        event="device"
      />
      {controls.hasNoDevices && (
        <button
          ref={props.devicesButtonRef}
          type="button"
          onClick={myDevices.loadError ? props.onEditDevices : props.onChooseDevices}
          className="flex min-h-12.5 w-full cursor-pointer items-center py-2 pl-5 text-left focus-visible:-outline-offset-3"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[0.9375rem] leading-5 font-medium">
              {myDevices.loadError ? 'Your devices' : 'Choose your device'}
            </span>
            <span className="block text-sm leading-5 text-soft">
              {myDevices.loadError ? 'Could not be loaded' : 'Used on every page'}
            </span>
          </span>
          <span className="-my-2 grid size-11.5 shrink-0 place-items-center text-soft">
            <ChevronRight aria-hidden className="size-4.5" />
          </span>
        </button>
      )}
      {myDevices.devices.length === 0 && !controls.hasNoDevices && (
        <div className="flex min-h-14.5 flex-col justify-center gap-2 px-5">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-36" />
        </div>
      )}
      {myDevices.devices.length > 0 && (
        <div>
          <FilterSwitch
            label={getOwnDeviceLabel(myDevices.devices.length, isMineOn, hasOtherDevices)}
            detail={getDeviceNames(myDevices.devices)}
            checked={isMineOn}
            onChange={controls.toggleMine}
          />
          <Button
            ref={props.devicesButtonRef}
            variant="link"
            size="sm"
            onClick={props.onEditDevices}
            className="-mt-2 mb-1 ml-1.5"
          >
            Edit your devices
          </Button>
        </div>
      )}
      <FilterSwitch
        label="Include the same chip"
        detail={hasDevice ? sameChip && getSameChipDetail(sameChip) : 'Choose a device first'}
        disabled={!hasDevice || (!filters.sameChip && !sameChip?.more)}
        checked={hasDevice && filters.sameChip}
        onChange={(checked) =>
          controls.change(
            { ...filters, sameChip: checked },
            { name: 'same_chip', labels: checked ? (sameChip?.chips ?? []) : [] },
          )
        }
      />
    </>
  )
}

function getOwnDeviceLabel(owned: number, isOn: boolean, hasOthers: boolean) {
  const label = owned === 1 ? 'Your device' : 'Your devices'
  return hasOthers && !isOn ? `Only ${label.toLowerCase()}` : label
}

function getSameChipDetail(sameChip: { chips: string[]; more: number }) {
  if (sameChip.chips.length === 0) return 'Chip not known'
  const chips = sameChip.chips.length === 1 ? sameChip.chips[0] : `${sameChip.chips.length} chips`
  return `${chips}, ${sameChip.more.toLocaleString('en')} more`
}
