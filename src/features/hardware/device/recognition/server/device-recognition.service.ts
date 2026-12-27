import { matchDevice } from './device-matcher'
import type {
  RecognizedDevices,
  RecognizeDeviceInput,
} from '@/features/hardware/device/recognition/shared/device-recognition.schemas'
import type { DevicesRepository } from '@/server/repositories/devices.repository'

export async function recognizeDevice(
  repository: Pick<DevicesRepository, 'listNames' | 'listSummaries'>,
  input: RecognizeDeviceInput,
  showNsfw?: boolean,
): Promise<RecognizedDevices> {
  const match = matchDevice(input, await repository.listNames())
  const devices = match.ids.length > 0 ? await repository.listSummaries(match.ids, showNsfw) : []
  return { isCertain: match.isCertain && devices.length === 1, devices }
}
