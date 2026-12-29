import { keepPreviousData, skipToken } from '@tanstack/react-query'
import { FollowUserButton } from '@/components/social/FollowUserButton'
import { SearchableList } from '@/components/social/SearchableList'
import { UserListRow } from '@/components/social/UserListRow'
import { useSearchableList } from '@/components/social/useSearchableList'
import { useIsVisitor } from '@/hooks/useIsVisitor'
import { api } from '@/lib/api'

interface Props {
  userId: string
  type: 'followers' | 'following'
}

export function FollowList(props: Props) {
  const list = useSearchableList()
  const input = { userId: props.userId, ...list.input }
  const isFollowers = props.type === 'followers'

  const followersQuery = api.social.getFollowers.useQuery(isFollowers ? input : skipToken, {
    placeholderData: keepPreviousData,
  })
  const followingQuery = api.social.getFollowing.useQuery(isFollowers ? skipToken : input, {
    placeholderData: keepPreviousData,
  })
  const query = isFollowers ? followersQuery : followingQuery
  const users =
    query.data?.visibility === 'visible'
      ? query.data.items.map((item) => ('follower' in item ? item.follower : item.following))
      : []

  const isVisitor = useIsVisitor()
  const viewerId = api.users.me.useQuery(undefined, { enabled: !isVisitor }).data?.id
  const otherIds = users.map((user) => user.id).filter((id) => id !== viewerId)
  const statusesQuery = api.social.getBulkFollowStatuses.useQuery(
    { userIds: otherIds },
    { enabled: Boolean(viewerId) && otherIds.length > 0, placeholderData: keepPreviousData },
  )
  const statuses = statusesQuery.data?.statuses ?? {}

  return (
    <SearchableList
      searchLabel="Search names"
      surface="flat"
      list={list}
      query={query}
      emptyText={isFollowers ? 'No followers yet' : 'Follows nobody yet'}
    >
      {users.map((user) => (
        <UserListRow key={user.id} user={user}>
          {user.id in statuses && user.id !== viewerId && (
            <FollowUserButton
              userId={user.id}
              userName={user.name}
              isFollowing={statuses[user.id] ?? false}
              variant="secondary"
              size="sm"
            />
          )}
        </UserListRow>
      ))}
    </SearchableList>
  )
}
