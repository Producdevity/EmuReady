import { keepPreviousData } from '@tanstack/react-query'
import { SearchableList } from '@/components/social/SearchableList'
import { UserListRow } from '@/components/social/UserListRow'
import { useSearchableList } from '@/components/social/useSearchableList'
import { LocalizedDate } from '@/components/ui'
import { useUserBlockActions } from '@/features/user-blocks/client/hooks/useUserBlockActions'
import { api } from '@/lib/api'
import { UserRowButton } from './UserRowButton'

export function BlockedList() {
  const list = useSearchableList()
  const blockActions = useUserBlockActions()
  const query = api.social.getBlockedUsers.useQuery(list.input, {
    placeholderData: keepPreviousData,
  })

  return (
    <SearchableList
      list={list}
      query={query}
      searchLabel="Search names"
      emptyText="You have not blocked anyone"
    >
      {query.data?.items.map(({ id, createdAt, receiver }) => (
        <UserListRow
          key={id}
          user={receiver}
          detail={
            <>
              Blocked <LocalizedDate date={createdAt} format="date" />
            </>
          }
        >
          <UserRowButton
            label="Unblock"
            userName={receiver.name}
            disabled={blockActions.isPending}
            onClick={() => void blockActions.unblock(receiver)}
          />
        </UserListRow>
      ))}
    </SearchableList>
  )
}
