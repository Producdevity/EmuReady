import { Cpu, Gamepad } from 'lucide-react'
import { useAccountSocs } from '@/app/profile/useAccountSocs'
import { usePreferences } from '@/app/profile/usePreferences'
import { List, ListSkeleton, LoadError, Section, SwitchRow } from '@/components/ui'
import {
  toDeviceOption,
  useDeviceOptions,
} from '@/features/hardware/device/client/hooks/useDeviceOptions'
import { toSocOption, useSocOptions } from '@/features/hardware/soc/client/hooks/useSocOptions'
import { useAccountDevices } from '@/hooks/useAccountDevices'
import { HardwareList } from './HardwareList'
import { PcPresets } from './PcPresets'

export function DeviceSettings() {
  const { query, preferences, change } = usePreferences('general')
  const deviceOptions = useDeviceOptions()
  const socOptions = useSocOptions()
  const accountDevices = useAccountDevices()
  const accountSocs = useAccountSocs()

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
        onAdd={(deviceId) =>
          settled(accountDevices.add({ deviceIds: [deviceId], startsWithDevices: false }))
        }
        onRemove={(deviceId) => settled(accountDevices.remove(deviceId))}
      />
      <HardwareList
        title="Your chips"
        icon={Cpu}
        addLabel="Add chip"
        searchPlaceholder="Search chips"
        emptyText="No chips added"
        saved={preferences.socPreferences.map((item) => toSocOption(item.soc))}
        options={socOptions}
        onAdd={(socId) => settled(accountSocs.add(socId))}
        onRemove={(socId) => settled(accountSocs.remove(socId))}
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
