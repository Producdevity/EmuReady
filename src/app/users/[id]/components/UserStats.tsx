import { useState } from 'react'
import { type UserProfile } from '@/app/users/[id]/user-profile'
import { DetailList, DetailRow, LocalizedDate, Modal, RatingMatrix } from '@/components/ui'
import { api } from '@/lib/api'
import { getTrustLevel } from '@/lib/trust/config'
import { FollowedGames } from './FollowedGames'
import { FollowList } from './FollowList'
import { StatButton } from './StatButton'

type OpenList = 'followers' | 'following' | 'games'

interface Props {
  user: UserProfile
}

export function UserStats(props: Props) {
  const { user } = props
  const [openList, setOpenList] = useState<OpenList | null>(null)
  const followCountsQuery = api.social.getFollowCounts.useQuery({ userId: user.id })
  const followedGamesQuery = api.gameFollows.getGameFollowCount.useQuery({ userId: user.id })

  const followers = followCountsQuery.data?.followersCount ?? user._count.followers
  const following = followCountsQuery.data?.followingCount ?? user._count.following
  const games =
    followedGamesQuery.data?.visibility === 'visible'
      ? followedGamesQuery.data.counts.followedGames
      : null
  const { contributionSummary: contributions, voteSummary: votes } = user

  function close() {
    setOpenList(null)
  }

  return (
    <>
      {user.ratings.some((rating) => rating.count > 0) && (
        <RatingMatrix
          ratings={user.ratings}
          rows={9}
          dotsPerRow={3}
          className="rounded-card bg-well px-4.5 pt-5 pb-4 shadow-sunken desk:px-7"
        />
      )}

      <DetailList>
        <DetailRow label="Handheld Reports">{formatCount(contributions?.listings)}</DetailRow>
        <DetailRow label="PC Reports">{formatCount(contributions?.pcListings)}</DetailRow>
        {contributions && contributions.games > 0 && (
          <DetailRow label="Games added">{formatCount(contributions.games)}</DetailRow>
        )}
        {contributions?.lastContributionAt && (
          <DetailRow label="Last contribution">
            <LocalizedDate date={contributions.lastContributionAt} format="date" />
          </DetailRow>
        )}
        {user.mostUsedDevice && (
          <DetailRow label="Most used device">{user.mostUsedDevice}</DetailRow>
        )}
        <DetailRow label="Votes received">
          {votes && votes.total > 0
            ? `${formatCount(votes.total)}, ${Math.round((votes.upvotes / votes.total) * 100)}% helpful`
            : '0'}
        </DetailRow>
        <DetailRow label="Trust">
          {`${getTrustLevel(user.trustScore).name}, ${formatCount(user.trustScore)}`}
        </DetailRow>
        <DetailRow label="Followers">
          <StatButton label="show followers" onClick={() => setOpenList('followers')}>
            {formatCount(followers)}
          </StatButton>
        </DetailRow>
        <DetailRow label="Following">
          <StatButton label="show followed users" onClick={() => setOpenList('following')}>
            {formatCount(following)}
          </StatButton>
        </DetailRow>
        {games !== null && (
          <DetailRow label="Games followed">
            <StatButton label="show followed games" onClick={() => setOpenList('games')}>
              {formatCount(games)}
            </StatButton>
          </DetailRow>
        )}
      </DetailList>

      <Modal
        isOpen={openList === 'followers'}
        onClose={close}
        title={followers === 1 ? '1 follower' : `${formatCount(followers)} followers`}
      >
        <FollowList userId={user.id} type="followers" />
      </Modal>
      <Modal
        isOpen={openList === 'following'}
        onClose={close}
        title={`${formatCount(following)} following`}
      >
        <FollowList userId={user.id} type="following" />
      </Modal>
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

function formatCount(count = 0) {
  return count.toLocaleString('en')
}
