import { keepPreviousData } from '@tanstack/react-query'
import { SearchableList } from '@/components/social/SearchableList'
import { UserListRow } from '@/components/social/UserListRow'
import { useSearchableList } from '@/components/social/useSearchableList'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { UserRowButton } from './UserRowButton'

interface Props {
  userId: string
}

export function FollowingList(props: Props) {
  const utils = api.useUtils()
  const list = useSearchableList()
  const query = api.social.getFollowing.useQuery(
    { userId: props.userId, ...list.input },
    { placeholderData: keepPreviousData },
  )
  const unfollow = api.social.unfollow.useMutation({
    onSuccess: () => utils.social.invalidate(),
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })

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
              disabled={unfollow.isPending}
              onClick={() => unfollow.mutate({ userId: following.id })}
            />
          </UserListRow>
        ))}
    </SearchableList>
  )
}
