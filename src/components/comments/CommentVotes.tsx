'use client'

import { ChevronDown, ChevronUp } from 'lucide-react'
import { useOptimistic, useTransition } from 'react'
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

const IDLE_COLOR = 'text-gray-500 dark:text-gray-400'
const BUTTON_CLASS =
  'p-1 rounded enabled:hover:bg-gray-100 dark:enabled:hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60'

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
    <div className="flex items-center space-x-1">
      <button
        type="button"
        onClick={() => handleVote(true)}
        disabled={!props.isSignedIn}
        aria-label="Upvote comment"
        aria-pressed={current.vote === true}
        title={props.isSignedIn ? 'Upvote' : 'Sign in to vote'}
        className={cn(BUTTON_CLASS, current.vote === true ? 'text-blue-500' : IDLE_COLOR)}
      >
        <ChevronUp className="h-4 w-4" />
      </button>

      <span
        className={cn(
          'font-medium',
          current.score > 0 ? 'text-blue-500' : current.score < 0 ? 'text-red-500' : IDLE_COLOR,
        )}
      >
        {current.score}
      </span>

      <button
        type="button"
        onClick={() => handleVote(false)}
        disabled={!props.isSignedIn}
        aria-label="Downvote comment"
        aria-pressed={current.vote === false}
        title={props.isSignedIn ? 'Downvote' : 'Sign in to vote'}
        className={cn(BUTTON_CLASS, current.vote === false ? 'text-red-500' : IDLE_COLOR)}
      >
        <ChevronDown className="h-4 w-4" />
      </button>
    </div>
  )
}
