import {
  NOTIFICATION_SWITCH_GROUPS,
  type NotificationSwitch,
} from '@/app/profile/notification-switches'
import { useNotificationPreferences } from '@/app/profile/useNotificationPreferences'
import { List, ListSkeleton, LoadError, Section, SwitchRow } from '@/components/ui'
import { isInAppEnabledByDefault } from '@/features/notifications/shared/notification-types'
import { UNDO_MS } from '@/hooks/useUndoableAction'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { formatCountLabel } from '@/utils/text'
import { CombinedSwitchRow } from './CombinedSwitchRow'

interface Props {
  userId: string
}

export function NotificationSettings(props: Props) {
  const preferences = useNotificationPreferences()
  const { types, isEnabled, change } = preferences
  const hardware = api.userPreferences.get.useQuery().data
  const games = api.gameFollows.getGameFollowCount.useQuery({ userId: props.userId }).data

  if (preferences.isPending) return <ListSkeleton rows={6} />
  if (!types) {
    return (
      <LoadError
        title="The notification settings could not be loaded"
        isRetrying={preferences.isRetrying}
        onRetry={preferences.retry}
      />
    )
  }

  const enabled = types.filter(isEnabled)
  const subjects = {
    games:
      games?.visibility === 'visible'
        ? formatCountLabel('game', games.counts.followedGames)
        : undefined,
    devices: hardware && formatCountLabel('device', hardware.devicePreferences.length),
    chips: hardware && formatCountLabel('chip', hardware.socPreferences.length),
  }

  function turnAll(isOn: boolean) {
    if (isOn) {
      change(types?.filter(isInAppEnabledByDefault) ?? [], true)
      return
    }
    change(enabled, false)
    toast.success('All notifications turned off', {
      duration: UNDO_MS,
      action: { label: 'Undo', onClick: () => change(enabled, true) },
    })
  }

  function renderSwitch(item: NotificationSwitch) {
    const settings = item.types.filter(({ type }) => types?.includes(type))
    if (settings.length === 0) return null
    return (
      <CombinedSwitchRow
        key={item.label}
        label={item.label}
        detail={item.subject ? subjects[item.subject] : item.detail}
        settings={settings.map(({ type, name }) => ({ id: type, name, isOn: isEnabled(type) }))}
        onChange={change}
      />
    )
  }

  return (
    <div className="space-y-7">
      <List>
        <SwitchRow
          label="Notifications"
          detail={enabled.length === 0 ? 'Everything below is off' : undefined}
          checked={enabled.length > 0}
          onChange={turnAll}
        />
      </List>
      {NOTIFICATION_SWITCH_GROUPS.map((group) => (
        <Section key={group.title} title={group.title}>
          <List>{group.switches.map(renderSwitch)}</List>
        </Section>
      ))}
    </div>
  )
}
