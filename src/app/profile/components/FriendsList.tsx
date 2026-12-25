import { keepPreviousData } from '@tanstack/react-query'
import { SearchableList } from '@/components/social/SearchableList'
import { UserListRow } from '@/components/social/UserListRow'
import { useSearchableList } from '@/components/social/useSearchableList'
import { Section, useConfirmDialog } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { UserRowButton } from './UserRowButton'

interface Props {
  userId: string
}

export function FriendsList(props: Props) {
  const utils = api.useUtils()
  const confirm = useConfirmDialog()
  const list = useSearchableList()
  const query = api.social.getFriends.useQuery(
    { userId: props.userId, ...list.input },
    { placeholderData: keepPreviousData },
  )
  const remove = api.social.removeFriend.useMutation({
    onSuccess: () => utils.social.invalidate(),
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })

  async function confirmRemoval(userId: string, name: string | null) {
    const isConfirmed = await confirm({
      title: `Remove ${name ?? 'this user'} from your friends?`,
      description: 'They are not told. You can send a new friend request later.',
      confirmText: 'Remove',
    })
    if (isConfirmed) remove.mutate({ userId })
  }

  return (
    <Section title="Friends">
      <SearchableList
        list={list}
        query={query}
        searchLabel="Search names"
        emptyText="No friends yet"
      >
        {query.data?.items.map(({ id, sender, receiver }) => {
          const friend = sender.id === props.userId ? receiver : sender
          return (
            <UserListRow key={id} user={friend}>
              <UserRowButton
                label="Remove"
                userName={friend.name}
                disabled={remove.isPending}
                onClick={() => void confirmRemoval(friend.id, friend.name)}
              />
            </UserListRow>
          )
        })}
      </SearchableList>
    </Section>
  )
}
