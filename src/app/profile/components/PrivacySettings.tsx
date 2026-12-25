import { type Settings, usePreferences } from '@/app/profile/usePreferences'
import { List, ListSkeleton, LoadError, Section, SwitchRow } from '@/components/ui'

interface Setting {
  key: keyof Settings
  label: string
}

const SHOWN_ON_PAGE: Setting[] = [
  { key: 'showActivityInFeed', label: 'My reports in the activity of others' },
  { key: 'showVotingActivity', label: 'My votes' },
  { key: 'bookmarksVisible', label: 'My saved reports' },
  { key: 'followedGamesVisible', label: 'Games I follow' },
  { key: 'followersVisible', label: 'My followers' },
  { key: 'followingVisible', label: 'Users I follow' },
]

const CONTACT: Setting[] = [
  { key: 'allowFollows', label: 'Others can follow me' },
  { key: 'allowFriendRequests', label: 'Others can send friend requests' },
]

export function PrivacySettings() {
  const { query, preferences, change } = usePreferences('privacy')

  if (query.isPending) return <ListSkeleton rows={6} />
  if (!preferences) {
    return (
      <LoadError
        title="The privacy settings could not be loaded"
        onRetry={() => query.refetch()}
        isRetrying={query.isRefetching}
      />
    )
  }

  function renderSwitch({ key, label }: Setting) {
    return (
      <SwitchRow
        key={key}
        label={label}
        checked={preferences?.[key] ?? false}
        onChange={(checked) => change({ [key]: checked })}
      />
    )
  }

  return (
    <div className="space-y-7">
      <List>
        <SwitchRow
          label="Public profile"
          detail="Others see your page, reports and trust"
          checked={preferences.profilePublic}
          onChange={(profilePublic) => change({ profilePublic })}
        />
      </List>
      <Section title="Shown on my page">
        <List>{SHOWN_ON_PAGE.map(renderSwitch)}</List>
      </Section>
      <Section title="Contact">
        <List>{CONTACT.map(renderSwitch)}</List>
      </Section>
    </div>
  )
}
