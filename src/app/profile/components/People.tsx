import { SegmentedTabs } from '@/components/ui'
import { WIDE_QUERY } from '@/data/breakpoints'
import { useMediaQuery } from '@/hooks'
import { useUrlParams } from '@/hooks/useUrlParams'
import { api } from '@/lib/api'
import { BlockedList } from './BlockedList'
import { FollowersList } from './FollowersList'
import { FollowingList } from './FollowingList'
import { FriendRequests } from './FriendRequests'
import { FriendsList } from './FriendsList'

const LISTS = [
  { id: 'followers', label: 'Followers' },
  { id: 'following', label: 'Following' },
  { id: 'friends', label: 'Friends' },
  { id: 'blocked', label: 'Blocked' },
] as const

type ListId = (typeof LISTS)[number]['id']

interface Props {
  userId: string
}

export function People(props: Props) {
  const { userId } = props
  const { params, changeParams } = useUrlParams()
  const isWide = useMediaQuery(WIDE_QUERY)
  const list = LISTS.find((candidate) => candidate.id === params.get('list'))?.id ?? 'followers'

  const follows = api.social.getFollowCounts.useQuery({ userId }).data
  const friends = api.social.getFriends.useQuery({ userId, limit: 1 }).data
  const blocked = api.social.getBlockedUsers.useQuery({ limit: 1 }).data
  const counts: Record<ListId, number | undefined> = {
    followers: follows?.followersCount ?? undefined,
    following: follows?.followingCount ?? undefined,
    friends: friends?.pagination.total,
    blocked: blocked?.pagination.total,
  }

  return (
    <>
      <FriendRequests />
      <SegmentedTabs
        tabs={LISTS.map((item) => ({ ...item, count: isWide ? counts[item.id] : undefined }))}
        activeTab={list}
        onTabChange={(id) => changeParams((next) => next.set('list', id))}
        className="mb-4 w-full"
      />
      {list === 'followers' && <FollowersList userId={userId} />}
      {list === 'following' && <FollowingList userId={userId} />}
      {list === 'friends' && <FriendsList userId={userId} />}
      {list === 'blocked' && <BlockedList />}
    </>
  )
}
