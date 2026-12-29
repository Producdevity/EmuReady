import { type ListingType } from '@/schemas/common'

export interface AnswerFilters {
  type: ListingType
  deviceIds: string[]
  emulatorIds: string[]
  onEmulatorChange: (emulator: { id: string; name: string } | null) => void
  onAllDevices: () => void
  onTypeChange: () => void
}
