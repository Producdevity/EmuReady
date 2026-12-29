import { useState } from 'react'
import { type UserProfile } from '@/app/users/[id]/user-profile'
import { Modal, RatingMatrix } from '@/components/ui'
import { api } from '@/lib/api'
import { useLocalizedDate } from '@/utils/date'
import { FollowedGames } from './FollowedGames'
import { FollowList } from './FollowList'
import { StatButton } from './StatButton'

type OpenList = 'followers' | 'following' | 'games'

interface Props {
  user: UserProfile
  /** The device the reports are narrowed to. */
  deviceId?: string
}

export function UserStats(props: Props) {
  const { user } = props
  const { formatTimeAgo } = useLocalizedDate()
  const [openList, setOpenList] = useState<OpenList | null>(null)
  const followedGamesQuery = api.gameFollows.getGameFollowCount.useQuery({ userId: user.id })

  const { followers, following } = user._count
  const games =
    followedGamesQuery.data?.visibility === 'visible'
      ? followedGamesQuery.data.counts.followedGames
      : null
  const { contributionSummary: contributions, voteSummary: votes } = user

  const facts: { label: string; value: string }[] = []
  if (contributions && contributions.total > 0) {
    facts.push({ label: 'Contributions', value: formatCount(contributions.total) })
    if (contributions.lastContributionAt) {
      facts.push({
        label: 'Last contribution',
        value: formatTimeAgo(contributions.lastContributionAt),
      })
    }
    if (contributions.games > 0) {
      facts.push({ label: 'Games added', value: formatCount(contributions.games) })
    }
  }
  if (votes && votes.total > 0) {
    const helpful = Math.round((votes.upvotes / votes.total) * 100)
    facts.push({
      label: 'Votes received',
      value: `${formatCount(votes.total)}, ${helpful}% helpful`,
    })
  }

  function close() {
    setOpenList(null)
  }

  const deviceLabel = user.filterOptions.devices.find(({ id }) => id === props.deviceId)?.label

  return (
    <>
      <div className="flex divide-x divide-line rounded-card large-text:flex-col large-text:divide-x-0 large-text:divide-y bg-card-face shadow-raised">
        {followers !== null && (
          <StatButton
            label={followers === 1 ? 'Follower' : 'Followers'}
            count={followers}
            onClick={() => setOpenList('followers')}
          />
        )}
        {following !== null && (
          <StatButton
            label="Following"
            count={following}
            onClick={() => setOpenList('following')}
          />
        )}
        {(games !== null || followedGamesQuery.isPending) && (
          <StatButton
            label={games === 1 ? 'Game' : 'Games'}
            count={games}
            onClick={() => setOpenList('games')}
          />
        )}
      </div>

      {user.ratings.some((rating) => rating.count > 0) && (
        <section className="rounded-card bg-well p-4 shadow-sunken desk:px-6">
          <h2 className="mb-4 font-semibold">
            {deviceLabel ? `Handheld ratings, ${deviceLabel}` : 'Handheld ratings'}
          </h2>
          <RatingMatrix ratings={user.ratings} rows={8} dotsPerRow={3} className="max-w-100" />
        </section>
      )}

      {facts.length > 0 && (
        <dl className="space-y-1 px-1">
          {facts.map((fact) => (
            <div key={fact.label} className="flex justify-between gap-4">
              <dt className="text-soft">{fact.label}</dt>
              <dd className="text-right tabular-nums">{fact.value}</dd>
            </div>
          ))}
        </dl>
      )}

      {followers !== null && (
        <Modal
          isOpen={openList === 'followers'}
          onClose={close}
          title={followers === 1 ? '1 follower' : `${formatCount(followers)} followers`}
        >
          <FollowList userId={user.id} type="followers" />
        </Modal>
      )}
      {following !== null && (
        <Modal
          isOpen={openList === 'following'}
          onClose={close}
          title={`${formatCount(following)} following`}
        >
          <FollowList userId={user.id} type="following" />
        </Modal>
      )}
      <Modal
        isOpen={openList === 'games'}
        onClose={close}
        title={games === 1 ? '1 game followed' : `${formatCount(games ?? 0)} games followed`}
      >
        <FollowedGames userId={user.id} />
      </Modal>
    </>
  )
}

function formatCount(count: number) {
  return count.toLocaleString('en')
}
