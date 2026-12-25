'use client'

import { useState } from 'react'
import { Button, type ButtonProps, StableLabel } from '@/components/ui'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'

interface Props extends Pick<ButtonProps, 'variant' | 'size' | 'className'> {
  userId: string
  userName: string | null
  isFollowing: boolean
}

export function FollowUserButton(props: Props) {
  const { userId } = props
  const utils = api.useUtils()
  const [optimisticFollowing, setOptimisticFollowing] = useState<boolean | null>(null)

  const options = {
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error))
    },
    onSettled: async () => {
      await Promise.all([
        utils.social.isFollowing.invalidate({ userId }),
        utils.social.getBulkFollowStatuses.invalidate(),
        utils.social.getFollowCounts.invalidate(),
        utils.social.getFollowing.invalidate(),
      ])
      setOptimisticFollowing(null)
    },
  }
  const follow = api.social.follow.useMutation(options)
  const unfollow = api.social.unfollow.useMutation(options)

  const isFollowing = optimisticFollowing ?? props.isFollowing

  function toggle() {
    if (follow.isPending || unfollow.isPending) return
    setOptimisticFollowing(!isFollowing)
    if (isFollowing) unfollow.mutate({ userId })
    else follow.mutate({ userId })
  }

  return (
    <Button
      variant={isFollowing ? 'secondary' : (props.variant ?? 'primary')}
      size={props.size}
      className={props.className}
      aria-pressed={isFollowing}
      onClick={toggle}
    >
      <StableLabel label={isFollowing ? 'Following' : 'Follow'} labels={['Follow', 'Following']} />{' '}
      <span className="sr-only">{props.userName ?? 'this user'}</span>
    </Button>
  )
}
