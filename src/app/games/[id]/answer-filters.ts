import { type AnswerFilters } from '@/features/reports/game-reports/client/answer-filters'
import { type GameReportsBrowser } from './useGameReports'

/** Lets the answer at the top read and change the filters of the reports below it. */
export function getAnswerFilters({ controls }: GameReportsBrowser): AnswerFilters {
  const { filters, change, switchType } = controls

  return {
    type: filters.type,
    deviceIds: filters.type === 'handheld' ? filters.deviceIds : [],
    emulatorIds: filters.emulatorIds,
    onEmulatorChange: (emulator) =>
      change(
        { ...filters, emulatorIds: emulator ? [emulator.id] : [], settings: [] },
        { name: 'emulator', labels: emulator ? [emulator.name] : [] },
      ),
    onAllDevices: () => {
      if (filters.type !== 'handheld') return
      change(
        { ...filters, deviceIds: [], socIds: [], sameChip: false },
        { name: 'device', labels: [] },
      )
    },
    onTypeChange: switchType,
  }
}
