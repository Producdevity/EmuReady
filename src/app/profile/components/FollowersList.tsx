import { keepPreviousData } from '@tanstack/react-query'
import { SearchableList } from '@/components/social/SearchableList'
import { UserListRow } from '@/components/social/UserListRow'
import { useSearchableList } from '@/components/social/useSearchableList'
import { useConfirmDialog } from '@/components/ui'
import { useFollowMutations } from '@/features/social/client/hooks/useFollowMutations'
import { api } from '@/lib/api'
import { UserRowButton } from './UserRowButton'

interface Props {
  userId: string
}

export function FollowersList(props: Props) {
  const confirm = useConfirmDialog()
  const list = useSearchableList()
  const query = api.social.getFollowers.useQuery(
    { userId: props.userId, ...list.input },
    { placeholderData: keepPreviousData },
  )
  const { removeFollower: remove } = useFollowMutations()

  async function confirmRemoval(userId: string, name: string | null) {
    const isConfirmed = await confirm({
      title: `Remove ${name ?? 'this user'} from your followers?`,
      description: 'They are not told. They can follow you again.',
      confirmText: 'Remove',
    })
    if (isConfirmed) remove.mutate({ userId })
  }

  return (
    <SearchableList
      list={list}
      query={query}
      searchLabel="Search names"
      emptyText="No followers yet"
    >
      {query.data?.visibility === 'visible' &&
        query.data.items.map(({ id, follower }) => (
          <UserListRow key={id} user={follower}>
            <UserRowButton
              label="Remove"
              userName={follower.name}
              isBusy={remove.isPending}
              onClick={() => void confirmRemoval(follower.id, follower.name)}
            />
          </UserListRow>
        ))}
    </SearchableList>
  )
}
