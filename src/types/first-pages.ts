import { type DeviceGrouping } from '@/features/reports/hardware-results/shared/hardware-results.schemas'
import { type RouterInput, type RouterOutput } from '@/types/trpc'

type HardwareInput = RouterInput['hardwareResults']
type HardwareOutput = RouterOutput['hardwareResults']
type Scales = RouterOutput['performanceScales']['get']

/** Answers that the server sends with a page, and the question they answer. */
export interface FirstEmulatorsPage {
  input: NonNullable<HardwareInput['emulators']>
  data: HardwareOutput['emulators']
}

export interface FirstEmulatorPage {
  input: HardwareInput['emulator']
  results: HardwareOutput['emulator']
  scales: Scales
}

export interface FirstDevicesPage {
  input: NonNullable<HardwareInput['devices']>
  data: HardwareOutput['devices']
  grouping: DeviceGrouping
  groups: HardwareOutput['deviceGroups']
  scales: Scales
}

export interface FirstDevicePage {
  input: HardwareInput['device']
  results: HardwareOutput['device']
  scales: Scales
}
