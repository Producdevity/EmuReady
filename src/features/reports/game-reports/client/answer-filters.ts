import { type ListingType } from '@/schemas/common'

/** The filters of the reports below, which the answer reads and changes. */
export interface AnswerFilters {
  type: ListingType
  deviceIds: string[]
  emulatorIds: string[]
  /** `null` shows the reports of all emulators. */
  onEmulatorChange: (emulator: { id: string; name: string } | null) => void
  onAllDevices: () => void
  onTypeChange: () => void
}
