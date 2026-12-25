import { ChevronRight, Eye } from 'lucide-react'
import Link from 'next/link'
import { type Settings, usePreferences } from '@/app/profile/usePreferences'
import { Button, List, ListRow, ListSkeleton, LoadError, Section, SwitchRow } from '@/components/ui'
import { api } from '@/lib/api'
import { CombinedSwitchRow } from './CombinedSwitchRow'

type SettingKey = keyof Settings

interface Switch {
  label: string
  settings: { id: SettingKey; name: string }[]
}

function single(label: string, id: SettingKey): Switch {
  return { label, settings: [{ id, name: label }] }
}

const SHOWN_ON_PAGE: Switch[] = [
  {
    label: 'Followers and followed users',
    settings: [
      { id: 'followersVisible', name: 'followers' },
      { id: 'followingVisible', name: 'followed users' },
    ],
  },
  single('Games I follow', 'followedGamesVisible'),
  single('Votes', 'showVotingActivity'),
  single('Saved reports', 'bookmarksVisible'),
]

const ACTIVITY = single('My new reports appear in the activity of others', 'showActivityInFeed')

const CONTACT: Switch[] = [
  single('Others can follow me', 'allowFollows'),
  single('Others can send friend requests', 'allowFriendRequests'),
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

  function renderSwitch({ label, settings }: Switch) {
    return (
      <CombinedSwitchRow
        key={label}
        label={label}
        settings={settings.map((setting) => ({
          ...setting,
          isOn: preferences?.[setting.id] ?? false,
        }))}
        onChange={(ids, isOn) => change(Object.fromEntries(ids.map((id) => [id, isOn])))}
      />
    )
  }

  return (
    <div className="space-y-7">
      <List>
        <SwitchRow
          label="Public profile"
          detail={
            preferences.profilePublic ? 'Everybody can open your page' : 'Others only see your name'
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
