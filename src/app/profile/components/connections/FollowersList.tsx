'use client'

import { skipToken } from '@tanstack/react-query'
import { UserMinus } from 'lucide-react'
import { Button } from '@/components/ui'
import { api } from '@/lib/api'
import { logger } from '@/lib/logger'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { SocialConnectionList } from './SocialConnectionList'
import type { RouterInput } from '@/types/trpc'

interface Props {
  variant: 'followers' | 'following'
  userId: string
  page: number
  limit: number
  search: string
  onPageChange: (page: number) => void
}

const CONFIG = {
  followers: {
    successMessage: 'Follower removed',
    emptyMessage: 'No followers yet',
    buttonLabel: 'Remove',
    actionSkeletonClassName: 'w-20',
  },
  following: {
    successMessage: 'Unfollowed successfully',
    emptyMessage: 'Not following anyone',
    buttonLabel: 'Unfollow',
    actionSkeletonClassName: 'w-24',
  },
} as const

function FollowConnectionList(props: Props) {
  const utils = api.useUtils()
  const queryInput = {
    userId: props.userId,
    page: props.page,
    limit: props.limit,
    search: props.search || undefined,
  }

  const followersQuery = api.social.getFollowers.useQuery(
    props.variant === 'followers' ? queryInput : skipToken,
  )
  const followingQuery = api.social.getFollowing.useQuery(
    props.variant === 'following' ? queryInput : skipToken,
  )

  const config = CONFIG[props.variant]

  function refreshAfter(variant: Props['variant']) {
    const list = variant === 'followers' ? utils.social.getFollowers : utils.social.getFollowing
    return {
      onSuccess: (_result: unknown, peer: RouterInput['social']['unfollow']) => {
        toast.success(CONFIG[variant].successMessage)
        return Promise.all([
          list.invalidate({ userId: props.userId }),
          utils.users.getUserById.invalidate({ userId: props.userId }),
          utils.users.getUserById.invalidate(peer),
        ]).catch((error) => logger.error('Failed to refresh follow data', error))
      },
      onError: (error: unknown) => toast.error(getErrorMessage(error)),
    }
  }
  const removeFollowerMutation = api.social.removeFollower.useMutation(refreshAfter('followers'))
  const unfollowMutation = api.social.unfollow.useMutation(refreshAfter('following'))

  const mutation = props.variant === 'followers' ? removeFollowerMutation : unfollowMutation

  const followersData = followersQuery.data
  const followingData = followingQuery.data

  const items =
    props.variant === 'followers' && followersData?.visibility === 'visible'
      ? followersData.items.map((item) => ({ id: item.id, user: item.follower }))
      : props.variant === 'following' && followingData?.visibility === 'visible'
        ? followingData.items.map((item) => ({ id: item.id, user: item.following }))
        : undefined

  const query = props.variant === 'followers' ? followersQuery : followingQuery
  const data = query.data

  return (
    <SocialConnectionList
      items={items}
      isPending={query.isPending}
      pagination={data?.visibility === 'visible' ? data.pagination : undefined}
      onPageChange={props.onPageChange}
      emptyMessage={config.emptyMessage}
      actionSkeletonClassName={config.actionSkeletonClassName}
      skeletonRows={props.limit}
      renderAction={(user) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => mutation.mutate({ userId: user.id })}
          disabled={mutation.isPending}
          icon={UserMinus}
        >
          {config.buttonLabel}
        </Button>
      )}
    />
  )
}

export default FollowConnectionList
