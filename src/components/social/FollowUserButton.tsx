'use client'

import { Button, type ButtonProps, StableLabel } from '@/components/ui'
import { useFollowMutations } from '@/features/social/client/hooks/useFollowMutations'
interface Props extends Pick<ButtonProps, 'variant' | 'size' | 'className'> {
  userId: string
  userName: string | null
  isFollowing: boolean
}

export function FollowUserButton(props: Props) {
  const { userId } = props
  const { follow, unfollow } = useFollowMutations()
  const pending = follow.isPending || unfollow.isPending
  const isFollowing = pending ? follow.isPending : props.isFollowing

  function toggle() {
    if (follow.isPending || unfollow.isPending) return
    if (isFollowing) unfollow.mutate({ userId })
    else follow.mutate({ userId })
  }

  return (
    <Button
      variant={isFollowing ? 'secondary' : (props.variant ?? 'primary')}
      size={props.size}
      className={props.className}
      disabled={pending}
      aria-pressed={isFollowing}
      onClick={toggle}
    >
      <StableLabel label={isFollowing ? 'Following' : 'Follow'} labels={['Follow', 'Following']} />{' '}
      <span className="sr-only">{props.userName ?? 'this user'}</span>
    </Button>
  )
}
