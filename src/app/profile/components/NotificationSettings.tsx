import { NOTIFICATION_SWITCH_GROUPS } from '@/app/profile/notification-switches'
import { useNotificationPreferences } from '@/app/profile/useNotificationPreferences'
import { Button, List, ListRow, ListSkeleton, LoadError, Section, SwitchRow } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import { formatCountLabel } from '@/utils/text'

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
        error={preferences.error}
        isRetrying={preferences.isRetrying}
        onRetry={preferences.retry}
      />
    )
  }

  const enabled = types.filter(isEnabled)
  const disabled = types.filter((type) => !isEnabled(type))
  const subjects = {
    games:
      games?.visibility === 'visible'
        ? formatCountLabel('game', games.counts.followedGames)
        : undefined,
    devices: hardware && formatCountLabel('device', hardware.devicePreferences.length),
    chips: hardware && formatCountLabel('chip', hardware.socPreferences.length),
  }

  /** Changes only the types that differ, so Undo brings the exact choice back. */
  function turnAll(isOn: boolean) {
    const changed = isOn ? disabled : enabled
    change(changed, isOn)
    toast.success(`All notifications turned ${isOn ? 'on' : 'off'}`, {
      action: { label: 'Undo', onClick: () => change(changed, !isOn) },
    })
  }

  return (
    <div className="space-y-7">
      <List>
        <ListRow
          title="Notifications"
          detail={`${enabled.length} of ${types.length} on`}
          trailing={
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" size="sm" onClick={() => turnAll(true)}>
                Turn all on
              </Button>
              <Button variant="secondary" size="sm" onClick={() => turnAll(false)}>
                Turn all off
              </Button>
            </div>
          }
        />
      </List>
      {NOTIFICATION_SWITCH_GROUPS.map((group) => (
        <Section key={group.title} title={group.title}>
          <List>
            {group.switches
              .filter(({ type }) => types.includes(type))
              .map(({ type, label, detail, subject }) => (
                <SwitchRow
                  key={type}
                  label={label}
                  detail={subject ? subjects[subject] : detail}
                  checked={isEnabled(type)}
                  onChange={(isOn) => change([type], isOn)}
                />
              ))}
          </List>
        </Section>
      ))}
    </div>
  )
}
