import { keepPreviousData } from '@tanstack/react-query'
import { SearchableList } from '@/components/social/SearchableList'
import { UserListRow } from '@/components/social/UserListRow'
import { useSearchableList } from '@/components/social/useSearchableList'
import { useFollowMutations } from '@/features/social/client/hooks/useFollowMutations'
import { api } from '@/lib/api'
import { UserRowButton } from './UserRowButton'

interface Props {
  userId: string
}

export function FollowingList(props: Props) {
  const list = useSearchableList()
  const query = api.social.getFollowing.useQuery(
    { userId: props.userId, ...list.input },
    { placeholderData: keepPreviousData },
  )
  const { unfollow } = useFollowMutations()

  return (
    <SearchableList
      list={list}
      query={query}
      searchLabel="Search names"
      emptyText="You follow nobody yet"
    >
      {query.data?.visibility === 'visible' &&
        query.data.items.map(({ id, following }) => (
          <UserListRow key={id} user={following}>
            <UserRowButton
              label="Unfollow"
              userName={following.name}
              isBusy={unfollow.isPending}
              onClick={() => unfollow.mutate({ userId: following.id })}
            />
          </UserListRow>
        ))}
    </SearchableList>
  )
}
