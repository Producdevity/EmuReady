import { type FilterSummary } from '@/features/reports/browse/client/filters/useFilterSummary'
import { type ReportFilterControls } from '@/features/reports/browse/client/filters/useReportFilters'
import { HardwarePanel } from './HardwarePanel'
import { MemoryPanel } from './MemoryPanel'
import { OptionPanel } from './OptionPanel'
import { SettingsPanel } from './SettingsPanel'
import { type FilterPanelId } from './useFilterPanels'

interface Props {
  panel: FilterPanelId
  controls: ReportFilterControls
  summary: FilterSummary
  onClose: () => void
}

export function FilterPanel(props: Props) {
  const { panel, controls, onClose } = props

  switch (panel) {
    case 'hardware':
      return <HardwarePanel controls={controls} onClose={onClose} />
    case 'memory':
      return <MemoryPanel controls={controls} summary={props.summary} onClose={onClose} />
    case 'settings': {
      const [emulator] = controls.names.selected?.options.emulatorIds ?? []
      return emulator ? (
        <SettingsPanel
          key={emulator.id}
          controls={controls}
          emulator={emulator}
          onClose={onClose}
        />
      ) : null
    }
    default:
      return <OptionPanel key={panel} controls={controls} filter={panel} onClose={onClose} />
  }
}
