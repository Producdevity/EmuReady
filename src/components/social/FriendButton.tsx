'use client'

import { Button, type ButtonProps } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props extends Pick<ButtonProps, 'size' | 'className'> {
  userId: string
  userName: string | null
  /** Whether the user accepts new friend requests. */
  canRequest: boolean
}

export function FriendButton(props: Props) {
  const { userId } = props
  const utils = api.useUtils()
  const relationshipQuery = api.social.getRelationshipStatus.useQuery({ userId })

  const options = {
    onSuccess: () => utils.social.getRelationshipStatus.invalidate({ userId }),
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error))
    },
  }
  const send = api.social.sendFriendRequest.useMutation(options)
  const respond = api.social.respondFriendRequest.useMutation(options)

  if (!relationshipQuery.data) return null
  const { isFriend, pendingRequest } = relationshipQuery.data
  const name = props.userName ?? 'this user'
  const button = { variant: 'secondary', size: props.size, className: props.className } as const

  if (isFriend || pendingRequest?.direction === 'sent') {
    return (
      <Button {...button} disabled>
        {isFriend ? 'Friends' : 'Request sent'}
      </Button>
    )
  }
  if (pendingRequest) {
    return (
      <Button
        {...button}
        aria-label={`Accept the friend request of ${name}`}
        isLoading={respond.isPending}
        onClick={() => respond.mutate({ requestId: pendingRequest.id, accept: true })}
      >
        Accept request
      </Button>
    )
  }
  if (!props.canRequest) return null
  return (
    <Button
      {...button}
      aria-label={`Add ${name} as a friend`}
      isLoading={send.isPending}
      onClick={() => send.mutate({ userId })}
    >
      Add friend
    </Button>
  )
}
