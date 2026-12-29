'use client'

import { ChevronDown, ChevronUp } from 'lucide-react'
import { useOptimistic, useTransition } from 'react'
import { Button, TickingNumber } from '@/components/ui'
import toast from '@/lib/toast'
import { cn } from '@/lib/utils'
import getErrorMessage from '@/utils/getErrorMessage'
import { toggleScoreVote, type ScoreState } from '@/utils/vote'

interface Props {
  score: number
  userVote: boolean | null
  isSignedIn: boolean
  /** Resolves when the comment shows the saved vote. */
  onVote: (isUpvote: boolean) => Promise<unknown>
}

const BUTTON_CLASS = 'size-10 text-soft unavailable:bg-transparent'

export function CommentVotes(props: Props) {
  const [isSaving, startSaving] = useTransition()
  const [current, showVote] = useOptimistic<ScoreState>({
    vote: props.userVote,
    score: props.score,
  })

  const handleVote = (isUpvote: boolean) => {
    if (isSaving) return

    startSaving(async () => {
      showVote(toggleScoreVote(current, isUpvote))
      try {
        await props.onVote(isUpvote)
      } catch (error) {
        toast.error(`Failed to vote: ${getErrorMessage(error)}`)
      }
    })
  }

  return (
    <div className="flex items-center">
      <Button
        variant="ghost"
        size="icon"
        onClick={() => handleVote(true)}
        disabled={!props.isSignedIn}
        aria-label="Upvote comment"
        aria-pressed={current.vote === true}
        title={props.isSignedIn ? 'Upvote' : 'Sign in to vote'}
        className={BUTTON_CLASS}
      >
        <ChevronUp aria-hidden />
      </Button>

      <span
        className={cn(
          'min-w-4 text-center font-semibold',
          current.vote === null ? 'text-soft' : 'text-accent',
        )}
      >
        <TickingNumber value={current.score} />
      </span>

      <Button
        variant="ghost"
        size="icon"
        onClick={() => handleVote(false)}
        disabled={!props.isSignedIn}
        aria-label="Downvote comment"
        aria-pressed={current.vote === false}
        title={props.isSignedIn ? 'Downvote' : 'Sign in to vote'}
        className={BUTTON_CLASS}
      >
        <ChevronDown aria-hidden />
      </Button>
    </div>
  )
}
