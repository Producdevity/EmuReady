import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import { isListedDriverValue } from '../../shared/driver-version'

/** Turns the driver filename from a config file into the listed driver, when there is one. */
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
