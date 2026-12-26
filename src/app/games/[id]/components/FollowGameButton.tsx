'use client'

import { useUser } from '@clerk/nextjs'
import { Bell } from 'lucide-react'
import { useState } from 'react'
import { Button, StableLabel, Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui'
import { STALE_TIMES } from '@/data/constants'
import { api } from '@/lib/api'
import toast from '@/lib/toast'
import getErrorMessage from '@/utils/getErrorMessage'
import { ApprovalStatus } from '@orm'

interface Props {
  gameId: string
  gameStatus: ApprovalStatus
}

export function FollowGameButton(props: Props) {
  const { user } = useUser()
  const utils = api.useUtils()
  const [optimisticFollowing, setOptimisticFollowing] = useState<boolean | null>(null)

  const statusQuery = api.gameFollows.isFollowing.useQuery(
    { gameId: props.gameId },
    { enabled: !!user, staleTime: STALE_TIMES.USER_ACTION },
  )

  const onError = (error: unknown) => {
    setOptimisticFollowing(null)
    toast.error(getErrorMessage(error))
  }

  const followMutation = api.gameFollows.follow.useMutation({
    onSuccess: async () => {
      await utils.gameFollows.isFollowing.invalidate({ gameId: props.gameId })
      setOptimisticFollowing(null)
      toast.success('You get a notification for new reports on this game')
      await Promise.all([
        utils.gameFollows.getGameFollowCount.invalidate(),
        utils.gameFollows.getFollowedGames.invalidate(),
      ])
    },
    onError,
  })

  const unfollowMutation = api.gameFollows.unfollow.useMutation({
    onSuccess: async () => {
      await utils.gameFollows.isFollowing.invalidate({ gameId: props.gameId })
      setOptimisticFollowing(null)
      await Promise.all([
        utils.gameFollows.getGameFollowCount.invalidate(),
        utils.gameFollows.getFollowedGames.invalidate(),
      ])
    },
    onError,
  })

  if (!user) return null
  if (props.gameStatus !== ApprovalStatus.APPROVED) return null

  const isFollowing = optimisticFollowing ?? statusQuery.data?.isFollowing ?? false
  const isPending = followMutation.isPending || unfollowMutation.isPending

  const handleToggle = () => {
    if (isPending) return

    setOptimisticFollowing(!isFollowing)

    if (isFollowing) {
      unfollowMutation.mutate({ gameId: props.gameId })
    } else {
      followMutation.mutate({ gameId: props.gameId })
    }
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="secondary"
          size="sm"
          icon={Bell}
          className="max-desk:justify-start"
          onClick={handleToggle}
          disabled={isPending || statusQuery.isPending}
          aria-pressed={isFollowing}
        >
          <StableLabel
            label={isFollowing ? 'Following' : 'Follow'}
            labels={['Follow', 'Following']}
          />
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom">
        {isFollowing
          ? 'You get a notification for new reports on this game'
          : 'Get a notification for new reports on this game'}
      </TooltipContent>
    </Tooltip>
  )
}
