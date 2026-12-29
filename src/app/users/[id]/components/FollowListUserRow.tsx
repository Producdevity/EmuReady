'use client'

import { UserMinus, UserPlus } from 'lucide-react'
import { ConnectionUserRow } from '@/app/profile/components/connections/ConnectionUserRow'
import { Button } from '@/components/ui'
import { useFollowMutations } from '@/features/social/client/hooks/useFollowMutations'
import type { RouterOutput } from '@/types/trpc'

type FollowUser = Extract<
  RouterOutput['social']['getFollowers'],
  { visibility: 'visible' }
>['items'][number]['follower']

interface Props {
  user: FollowUser
  currentUserId?: string
  isFollowing?: boolean
}

function FollowListUserRow(props: Props) {
  const isOwnProfile = props.currentUserId === props.user.id
  const isAuthenticated = Boolean(props.currentUserId)
  const { follow, unfollow } = useFollowMutations()
  const isPending = follow.isPending || unfollow.isPending
  const isFollowing = isPending ? follow.isPending : props.isFollowing

  const followAction =
    isAuthenticated && !isOwnProfile ? (
      isFollowing ? (
        <Button
          variant="outline"
          size="sm"
          onClick={() => unfollow.mutate({ userId: props.user.id })}
          disabled={isPending}
          icon={UserMinus}
        >
          Unfollow
        </Button>
      ) : (
        <Button
          variant="primary"
          size="sm"
          onClick={() => follow.mutate({ userId: props.user.id })}
          disabled={isPending}
          icon={UserPlus}
        >
          Follow
        </Button>
      )
    ) : undefined

  return <ConnectionUserRow user={props.user} action={followAction} />
}

export default FollowListUserRow
