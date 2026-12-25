import { joinNames } from '@/features/reports/browse/client/filters/filter-text'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { type FilterPanels } from '@/features/reports/browse/client/panels/useFilterPanels'
import { FilterRow } from './FilterRow'

interface Props {
  controls: ReportFilterControls
  panels: FilterPanels
}

/** Settings belong to one emulator, so without exactly one the row leads to the emulators. */
export function SettingsRow(props: Props) {
  const { controls, panels } = props
  const { filters, names } = controls
  const hasOneEmulator = filters.emulatorIds.length === 1
  const emulator = hasOneEmulator ? names.selected?.options.emulatorIds?.[0] : undefined
  const isSet = filters.settings.length > 0

  return (
    <FilterRow
      name={emulator ? `${emulator.name} settings` : 'Emulator settings'}
      value={hasOneEmulator ? getValue() || 'Any' : 'Choose one emulator first'}
      isHint={!hasOneEmulator}
      isPending={isSet && !names.selected}
      isSet={isSet}
      isOpen={panels.panel === 'settings'}
      onOpen={() => panels.togglePanel(hasOneEmulator ? 'settings' : 'emulatorIds')}
      onClear={() =>
        controls.change({ ...filters, settings: [] }, { name: 'emulator_settings', labels: [] })
      }
    />
  )

  function getValue() {
    return filters.settings
      .flatMap((setting) => {
        const field = names.selected?.settings.find(({ fieldId }) => fieldId === setting.fieldId)
        if (!field) return []
        const labels = field.values
          .filter(({ key }) => setting.values.includes(key))
          .map(({ label }) => label)
        return [`${field.label}: ${joinNames(labels)}`]
      })
      .join(', ')
  }
}
