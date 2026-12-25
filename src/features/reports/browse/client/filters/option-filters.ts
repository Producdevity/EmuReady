import { type OptionFilter } from '@/features/reports/browse/shared/report-browse.schemas'
import { type SelectableFilter } from '@/lib/analytics/filterAnalytics'

interface OptionFilterText {
  title: string
  /** For counts, such as "11 emulators". */
  noun: string
  groups: string
  event: SelectableFilter
}

export const OPTION_FILTER_TEXT: Record<OptionFilter, OptionFilterText> = {
  deviceIds: { title: 'Device', noun: 'device', groups: 'Brands', event: 'device' },
  socIds: { title: 'Chip', noun: 'chip', groups: 'Makers', event: 'soc' },
  gpuIds: { title: 'Graphics card', noun: 'graphics card', groups: 'Makers', event: 'gpu' },
  cpuIds: { title: 'Processor', noun: 'processor', groups: 'Makers', event: 'cpu' },
  os: { title: 'Operating system', noun: 'operating system', groups: '', event: 'os' },
  systemIds: { title: 'System', noun: 'system', groups: '', event: 'system' },
  emulatorIds: { title: 'Emulator', noun: 'emulator', groups: '', event: 'emulator' },
}
