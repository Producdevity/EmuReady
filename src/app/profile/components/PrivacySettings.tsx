import { ChevronRight, Eye } from 'lucide-react'
import Link from 'next/link'
import { type Settings, usePreferences } from '@/app/profile/usePreferences'
import { Button, List, ListRow, ListSkeleton, LoadError, Section, SwitchRow } from '@/components/ui'
import { api } from '@/lib/api'

interface Switch {
  setting: keyof Settings
  label: string
  /** Who still sees something when the switch is off. */
  detail?: string
}

const SHOWN_ON_PAGE: Switch[] = [
  {
    setting: 'followersVisible',
    label: 'My followers',
    detail: 'When off, only you and moderators can see the list. The number stays visible.',
  },
  {
    setting: 'followingVisible',
    label: 'Who I follow',
    detail: 'When off, only you and moderators can see the list. The number stays visible.',
  },
  {
    setting: 'followedGamesVisible',
    label: 'Games I follow',
    detail: 'When off, only you and moderators can see them.',
  },
  {
    setting: 'showVotingActivity',
    label: 'Votes',
    detail: 'When off, only you and moderators can see your votes.',
  },
  {
    setting: 'bookmarksVisible',
    label: 'Saved reports',
    detail: 'When off, only you and moderators can see them.',
  },
]

const ACTIVITY: Switch = {
  setting: 'showActivityInFeed',
  label: 'My new reports appear in the activity of others',
  detail: 'When off, your reports stay in the report lists and on your page.',
}

const CONTACT: Switch[] = [
  {
    setting: 'allowFollows',
    label: 'Others can follow me',
    detail: 'When off, your current followers stay.',
  },
  { setting: 'allowFriendRequests', label: 'Others can send friend requests' },
]

interface Props {
  userId: string
}

export function PrivacySettings(props: Props) {
  const { query, preferences, change } = usePreferences('privacy')
  const blocked = api.social.getBlockedUsers.useQuery({ limit: 1 }).data

  if (query.isPending) return <ListSkeleton rows={6} />
  if (!preferences) {
    return (
      <LoadError
        title="The privacy settings could not be loaded"
        error={query.error}
        onRetry={() => query.refetch()}
        isRetrying={query.isRefetching}
      />
    )
  }

  function renderSwitch({ setting, label, detail }: Switch) {
    return (
      <SwitchRow
        key={setting}
        label={label}
        detail={detail}
        checked={preferences?.[setting] ?? false}
        onChange={(isOn) => change({ [setting]: isOn })}
      />
    )
  }

  return (
    <div className="space-y-7">
      <List>
        <SwitchRow
          label="Public profile"
          detail={
            preferences.profilePublic
              ? 'Everybody can open your page.'
              : 'Others only see your name, picture and join date. Moderators still see your page.'
          }
          checked={preferences.profilePublic}
          onChange={(profilePublic) => change({ profilePublic })}
        />
        {preferences.profilePublic && (
          <ListRow
            title="My page"
            trailing={
              <Button asChild variant="secondary" size="sm" icon={Eye}>
                <Link href={`/users/${props.userId}`}>View page</Link>
              </Button>
            }
          />
        )}
      </List>
      <Section title="My page shows">
        <List>{SHOWN_ON_PAGE.map(renderSwitch)}</List>
      </Section>
      <Section title="Activity">
        <List>{renderSwitch(ACTIVITY)}</List>
      </Section>
      <Section title="Contact">
        <List>
          {CONTACT.map(renderSwitch)}
          <ListRow
            href="/profile?tab=connections&list=blocked"
            title="Blocked users"
            trailing={
              <>
                <span className="text-soft tabular-nums">
                  {blocked?.pagination.total.toLocaleString('en')}
                </span>
                <ChevronRight aria-hidden className="size-5 shrink-0" />
              </>
            }
          />
        </List>
        <p className="mt-3 px-1 text-sm text-soft">
          Your reports, comments and trust are always public.
        </p>
      </Section>
    </div>
  )
}
