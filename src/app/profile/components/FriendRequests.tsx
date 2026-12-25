import { UserListRow } from '@/components/social/UserListRow'
import { List, LoadError, LocalizedDate, Section } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { UserRowButton } from './UserRowButton'

/** Shows the newest ones. Older requests follow when these are answered. */
const LIMIT = 10

export function FriendRequests() {
  const utils = api.useUtils()
  const query = api.social.getFriendRequests.useQuery({ direction: 'received', limit: LIMIT })
  const respond = api.social.respondFriendRequest.useMutation({
    onSuccess: () => utils.social.invalidate(),
    onError: (error) => {
      toast.error(getErrorMessage(error))
    },
  })

  if (query.isError && !query.data) {
    return (
      <LoadError
        title="Friend requests could not be loaded"
        error={query.error}
        onRetry={() => query.refetch()}
      />
    )
  }
  if (!query.data?.items.length) return null

  return (
    <Section
      title={`Friend requests, ${query.data.pagination.total.toLocaleString('en')}`}
      className="mb-6"
    >
      <List>
        {query.data.items.map((request) => (
          <UserListRow
            key={request.id}
            user={request.sender}
            detail={
              <>
                Asked <LocalizedDate date={request.createdAt} format="date" />
              </>
            }
          >
            <UserRowButton
              label="Decline"
              userName={request.sender.name}
              disabled={respond.isPending}
              onClick={() => respond.mutate({ requestId: request.id, accept: false })}
            />
            <UserRowButton
              label="Accept"
              variant="primary"
              userName={request.sender.name}
              disabled={respond.isPending}
              onClick={() => respond.mutate({ requestId: request.id, accept: true })}
            />
          </UserListRow>
        ))}
      </List>
    </Section>
  )
}
