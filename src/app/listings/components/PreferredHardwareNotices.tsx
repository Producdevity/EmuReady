'use client'

import { type usePreferredHardwareFilters } from '@/app/listings/hooks/usePreferredHardwareFilters'
import { ActiveNotice } from './ActiveNotice'
import { AvailableNotice } from './AvailableNotice'

interface Props {
  defaultToUserDevices: boolean
  defaultToUserSocs: boolean
  deviceIds: string[]
  socIds: string[]
  preferred: ReturnType<typeof usePreferredHardwareFilters>
  onShowAllDevices: () => void
  onShowAllSocs: () => void
  onUseDevicePreferences: () => void
  onUseSocPreferences: () => void
}

export default function PreferredHardwareNotices(props: Props) {
  const preferred = props.preferred

  return (
    <div className="mt-6 space-y-6">
      {preferred.shouldUseUserDeviceFilter && (
        <ActiveNotice
          tone="blue"
          title="Filtered by your devices"
          description={`Showing results for ${preferred.userDeviceIds.length} of your preferred devices`}
          manageLabel="Manage devices"
          showAllLabel="Show all devices"
          onShowAll={props.onShowAllDevices}
        />
      )}
      {!preferred.shouldUseUserDeviceFilter &&
        props.defaultToUserDevices &&
        preferred.userDeviceIds.length > 0 &&
        props.deviceIds.length === 0 && (
          <AvailableNotice
            tone="blue"
            title={
              preferred.userDeviceFilterDisabled
                ? 'Your device preferences (disabled)'
                : 'Your device preferences available'
            }
            description={
              preferred.userDeviceFilterDisabled
                ? `You chose to see all devices. Click to filter by your ${preferred.userDeviceIds.length} preferred devices instead.`
                : `You have ${preferred.userDeviceIds.length} preferred devices. Enable filtering to show only reports for your devices.`
            }
            actionLabel={
              preferred.userDeviceFilterDisabled
                ? 'Filter by my devices'
                : 'Use my device preferences'
            }
            onAction={props.onUseDevicePreferences}
          />
        )}
      {preferred.shouldUseUserSocFilter && (
        <ActiveNotice
          tone="purple"
          title="Filtered by your SoCs"
          description={`Showing results for ${preferred.userSocIds.length} of your preferred SoCs`}
          manageLabel="Manage SoCs"
          showAllLabel="Show all SoCs"
          onShowAll={props.onShowAllSocs}
        />
      )}
      {!preferred.shouldUseUserSocFilter &&
        props.defaultToUserSocs &&
        preferred.userSocIds.length > 0 &&
        props.socIds.length === 0 && (
          <AvailableNotice
            tone="purple"
            title={
              preferred.userSocFilterDisabled
                ? 'Your SoC preferences (disabled)'
                : 'Your SoC preferences available'
            }
            description={
              preferred.userSocFilterDisabled
                ? `You chose to see all SoCs. Click to filter by your ${preferred.userSocIds.length} preferred SoCs instead.`
                : `You have ${preferred.userSocIds.length} preferred SoCs. Enable filtering to show only reports for your SoCs.`
            }
            actionLabel={
              preferred.userSocFilterDisabled ? 'Filter by my SoCs' : 'Use my SoC preferences'
            }
            onAction={props.onUseSocPreferences}
          />
        )}
    </div>
  )
}
