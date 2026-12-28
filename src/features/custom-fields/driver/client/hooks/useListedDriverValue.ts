import { isListedDriverValue } from '@/features/custom-fields/driver/shared/driver-version'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'

export function useListedDriverValue() {
  const utils = api.useUtils()

  return async function getListedDriverValue(value: string): Promise<string> {
    if (!value.trim() || isListedDriverValue(value)) return value
    try {
      const release = await utils.driverVersions.byFilename.fetch({ filename: value })
      return release?.value ?? value
    } catch (error) {
      logger.error('[useListedDriverValue] Could not look up the driver', error)
      return value
    }
  }
}
