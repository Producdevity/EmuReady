import { useListedDriverValue } from '@/features/custom-fields/driver/client/hooks/useListedDriverValue'
import { type EmulatorChoice } from '@/features/emulators/client/hooks/useEmulatorOptions'
import { type DeviceChoice } from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { api } from '@/lib/api'
import { type LastReports, NO_LAST_REPORTS, toLastReports } from './last-reports'
import { readLinkConfig } from './link-storage'
import { loadReportLink, type ReportLink } from './load-report-link'
import { loadOnlyEmulator } from './only-emulator'
import { type LinkSearch } from './report-link'

export interface ReportSources {
  lastReports: LastReports
  onlyDevice: DeviceChoice | null
  onlyEmulator: EmulatorChoice | null
  link: ReportLink
}

export function useReportSources() {
  const utils = api.useUtils()
  const getListedDriverValue = useListedDriverValue()

  async function loadLastReports(): Promise<LastReports> {
    try {
      const options = { retry: false, staleTime: 0 }
      return toLastReports(await utils.reportHistory.lastReports.fetch(undefined, options))
    } catch {
      return NO_LAST_REPORTS
    }
  }

  async function loadOnlyDevice(): Promise<DeviceChoice | null> {
    const preferences = await utils.userPreferences.get.fetch().catch(() => null)
    const devices = preferences?.devicePreferences ?? []
    return devices.length === 1 ? devices[0].device : null
  }

  return async function load(search: LinkSearch): Promise<ReportSources> {
    const [lastReports, onlyDevice, link] = await Promise.all([
      loadLastReports(),
      loadOnlyDevice(),
      loadReportLink({ utils, getListedDriverValue }, search, readLinkConfig(search)),
      // The choice of a saved PC would push the fields down when it comes later.
      utils.pcListings.presets.get.prefetch({}),
    ])
    const onlyEmulator =
      link.game && !link.emulator ? await loadOnlyEmulator(utils, link.game.system.id) : null
    return { lastReports, onlyDevice, onlyEmulator, link }
  }
}
