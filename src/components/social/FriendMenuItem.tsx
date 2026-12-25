'use client'

import { UserCheck, UserPlus } from 'lucide-react'
import { ActionMenuItem } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props {
  userId: string
  /** Whether the user accepts new friend requests. */
  canRequest: boolean
}

export function FriendMenuItem(props: Props) {
  const { userId } = props
  const utils = api.useUtils()
  const relationshipQuery = api.social.getRelationshipStatus.useQuery({ userId })

  function getOptions(successText: string) {
    return {
      onSuccess: () => {
        toast.success(successText)
        return utils.social.getRelationshipStatus.invalidate({ userId })
      },
      onError: (error: unknown) => {
        toast.error(getErrorMessage(error))
      },
    }
  }
  const send = api.social.sendFriendRequest.useMutation(getOptions('Friend request sent'))
  const respond = api.social.respondFriendRequest.useMutation(getOptions('Friend request accepted'))

  if (!relationshipQuery.data) return null
  const { isFriend, pendingRequest } = relationshipQuery.data

  if (isFriend || pendingRequest?.direction === 'sent') {
    return (
      <ActionMenuItem
        icon={UserCheck}
        label={isFriend ? 'Friends' : 'Friend request sent'}
        disabled
        onSelect={() => {}}
      />
    )
  }
  if (pendingRequest) {
    return (
      <ActionMenuItem
        icon={UserCheck}
        label="Accept friend request"
        disabled={respond.isPending}
        onSelect={() => respond.mutate({ requestId: pendingRequest.id, accept: true })}
      />
    )
  }
  if (!props.canRequest) return null
  return (
    <ActionMenuItem
      icon={UserPlus}
      label="Add friend"
      disabled={send.isPending}
      onSelect={() => send.mutate({ userId })}
    />
  )
}
