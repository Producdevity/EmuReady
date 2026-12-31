import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type ApiUtils } from './load-report-link'

export async function loadOnlyEmulator(
  utils: ApiUtils,
  systemId: string,
): Promise<EmulatorChoice | null> {
  const found = await utils.emulators.get.fetch({ systemId, limit: 2 }).catch(() => null)
  return found?.emulators.length === 1 ? found.emulators[0] : null
}
