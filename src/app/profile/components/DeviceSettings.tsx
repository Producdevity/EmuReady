import { Cpu, Gamepad } from 'lucide-react'
import { usePreferences } from '@/app/profile/usePreferences'
import { List, ListSkeleton, LoadError, Section, SwitchRow } from '@/components/ui'
import {
  toDeviceOption,
  useDeviceOptions,
} from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { toSocOption, useSocOptions } from '@/features/hardware/soc/client/hooks/useSocOptions'
import { trackEvent } from '@/lib/analytics'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { HardwareList } from './HardwareList'
import { PcPresets } from './PcPresets'

export function DeviceSettings() {
  const utils = api.useUtils()
  const { query, preferences, change } = usePreferences('general')
  const deviceOptions = useDeviceOptions()
  const socOptions = useSocOptions()

  const saveDevices = api.userPreferences.bulkUpdateDevices.useMutation({
    // Both lists are saved one after the other, so an older answer never wins.
    scope: { id: 'user-preferences' },
    onSuccess: (devicePreferences) => {
      utils.userPreferences.get.setData(
        undefined,
        (current) => current && { ...current, devicePreferences },
      )
      trackEvent('preference_update', { preference_type: 'device' })
      return utils.invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Your devices could not be saved'))
    },
  })

  const saveSocs = api.userPreferences.bulkUpdateSocs.useMutation({
    scope: { id: 'user-preferences' },
    onSuccess: (socPreferences) => {
      utils.userPreferences.get.setData(
        undefined,
        (current) => current && { ...current, socPreferences },
      )
      trackEvent('preference_update', { preference_type: 'soc' })
      return utils.invalidate()
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, 'Your chips could not be saved'))
    },
  })

  if (query.isPending) return <ListSkeleton rows={6} />
  if (!preferences) {
    return (
      <LoadError
        title="Your devices could not be loaded"
        error={query.error}
        onRetry={() => query.refetch()}
        isRetrying={query.isRefetching}
      />
    )
  }

  return (
    <div className="space-y-7">
      <HardwareList
        title="Your devices"
        icon={Gamepad}
        addLabel="Add device"
        searchPlaceholder="Search devices"
        emptyText="No devices added"
        saved={preferences.devicePreferences.map((item) => toDeviceOption(item.device))}
        options={deviceOptions}
        onSave={(deviceIds) => settled(saveDevices.mutateAsync({ deviceIds }))}
      />
      <HardwareList
        title="Your chips"
        icon={Cpu}
        addLabel="Add chip"
        searchPlaceholder="Search chips"
        emptyText="No chips added"
        saved={preferences.socPreferences.map((item) => toSocOption(item.soc))}
        options={socOptions}
        onSave={(socIds) => settled(saveSocs.mutateAsync({ socIds }))}
      />
      <PcPresets />
      <Section title="Games and Reports">
        <List>
          <SwitchRow
            label="Start with your devices as filter"
            checked={preferences.defaultToUserDevices}
            onChange={(defaultToUserDevices) => change({ defaultToUserDevices })}
          />
          <SwitchRow
            label="Start with your chips as filter"
            checked={preferences.defaultToUserSocs}
            onChange={(defaultToUserSocs) => change({ defaultToUserSocs })}
          />
          <SwitchRow
            label="Show adult content"
            detail="Games marked 18+"
            checked={preferences.showNsfw}
            onChange={(showNsfw) => change({ showNsfw })}
          />
        </List>
      </Section>
    </div>
  )
}

/** The mutation shows its own error. */
async function settled(request: Promise<unknown>) {
  await Promise.allSettled([request])
}
