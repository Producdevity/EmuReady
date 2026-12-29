import { useUser } from '@clerk/nextjs'
import { Cpu, MonitorSmartphone } from 'lucide-react'
import HandheldHardwareFilterFields from '@/app/listings/components/HandheldHardwareFilterFields'
import PreferredHardwareNotices from '@/app/listings/components/PreferredHardwareNotices'
import { CACHE_DURATIONS } from '@/data/constants'
import {
  createHardwareFilterHandler,
  type ReportHardwareFilters,
  type ReportListParams,
  selectedCountItem,
} from '@/features/reports/list/client'
import { REPORT_FILTERS } from '@/features/reports/list/shared/report-links'
import { api } from '@/lib/api'
import { parseArrayParam } from '@/utils/parse-params'
import { usePreferredHardwareFilters } from './usePreferredHardwareFilters'

export function useHandheldHardwareFilters(params: ReportListParams) {
  const user = useUser()
  const userQuery = api.users.me.useQuery(undefined, { enabled: user.isSignedIn === true })
  const userPreferencesQuery = api.userPreferences.get.useQuery(undefined, {
    enabled: user.isSignedIn === true && !!userQuery.data,
    staleTime: CACHE_DURATIONS.SHORT,
    gcTime: CACHE_DURATIONS.MEDIUM,
  })

  const deviceIds = parseArrayParam(params.getParam(REPORT_FILTERS.device))
  const socIds = parseArrayParam(params.getParam('socIds'))
  const preferred = usePreferredHardwareFilters({
    userPreferences: userPreferencesQuery.data,
    deviceIds,
    socIds,
  })

  function setDeviceIds(values: string[]) {
    params.updateFilters({ deviceIds: values })
    preferred.setUserDeviceFilterDisabled(true)
    if (values.length > 0) preferred.setUserSocFilterDisabled(true)
  }

  function setSocIds(values: string[]) {
    params.updateFilters({ socIds: values })
    preferred.setUserSocFilterDisabled(true)
    if (values.length > 0) preferred.setUserDeviceFilterDisabled(true)
  }

  const changeDevices = createHardwareFilterHandler('handheld', 'device', setDeviceIds)
  const changeSocs = createHardwareFilterHandler('handheld', 'soc', setSocIds)

  const filters: ReportHardwareFilters = {
    fields: (
      <HandheldHardwareFilterFields
        deviceIds={deviceIds}
        socIds={socIds}
        onDeviceChange={changeDevices}
        onSocChange={changeSocs}
      />
    ),
    notices: (
      <PreferredHardwareNotices
        defaultToUserDevices={userPreferencesQuery.data?.defaultToUserDevices ?? false}
        defaultToUserSocs={userPreferencesQuery.data?.defaultToUserSocs ?? false}
        deviceIds={deviceIds}
        socIds={socIds}
        preferred={preferred}
        onShowAllDevices={() => changeDevices([], [])}
        onShowAllSocs={() => changeSocs([], [])}
        onUseDevicePreferences={() => {
          preferred.enableUserDeviceFilter()
          params.updateFilters({ deviceIds: [] })
        }}
        onUseSocPreferences={() => {
          preferred.enableUserSocFilter()
          params.updateFilters({ socIds: [] })
        }}
      />
    ),
    badges: [
      {
        key: 'devices',
        count: deviceIds.length,
        icon: <MonitorSmartphone className="w-4 h-4" />,
        cardBgClass: 'bg-green-100 dark:bg-green-900/30',
        iconColorClass: 'text-green-600 dark:text-green-400',
        badgeBgClass: 'bg-green-500',
        delay: 0.1,
      },
      {
        key: 'socs',
        count: socIds.length,
        icon: <Cpu className="w-4 h-4" />,
        cardBgClass: 'bg-blue-100 dark:bg-blue-900/30',
        iconColorClass: 'text-blue-600 dark:text-blue-400',
        badgeBgClass: 'bg-blue-500',
        delay: 0.15,
      },
    ],
    activeItems: [
      ...selectedCountItem('devices', 'Devices', deviceIds, 'bg-green-500'),
      ...selectedCountItem('socs', 'SoCs', socIds, 'bg-purple-500'),
    ],
    clear: () => {
      params.updateFilters({ deviceIds: [], socIds: [] })
      preferred.setUserDeviceFilterDisabled(true)
      preferred.setUserSocFilterDisabled(true)
    },
  }

  return {
    filters,
    deviceIds: preferred.appliedDeviceIds,
    socIds: preferred.appliedSocIds,
  }
}
