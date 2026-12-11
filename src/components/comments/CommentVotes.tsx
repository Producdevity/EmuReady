import { ChevronDown, ChevronUp } from 'lucide-react'
import { cn } from '@/lib/utils'

interface Props {
  score: number
  userVote: boolean | null
  isSignedIn: boolean
  onVote: (isUpvote: boolean) => void
}

const IDLE_COLOR = 'text-gray-500 dark:text-gray-400'
const BUTTON_CLASS =
  'p-1 rounded enabled:hover:bg-gray-100 dark:enabled:hover:bg-gray-700 disabled:cursor-not-allowed disabled:opacity-60'

export function CommentVotes(props: Props) {
  return (
    <div className="flex items-center space-x-1">
      <button
        type="button"
        onClick={() => props.onVote(true)}
        disabled={!props.isSignedIn}
        aria-label="Upvote comment"
        aria-pressed={props.userVote === true}
        title={props.isSignedIn ? 'Upvote' : 'Sign in to vote'}
        className={cn(BUTTON_CLASS, props.userVote === true ? 'text-blue-500' : IDLE_COLOR)}
      >
        <ChevronUp className="h-4 w-4" />
      </button>

      <span
        className={cn(
          'font-medium',
          props.score > 0 ? 'text-blue-500' : props.score < 0 ? 'text-red-500' : IDLE_COLOR,
        )}
      >
        {props.score}
      </span>

      <button
        type="button"
        onClick={() => props.onVote(false)}
        disabled={!props.isSignedIn}
        aria-label="Downvote comment"
        aria-pressed={props.userVote === false}
        title={props.isSignedIn ? 'Downvote' : 'Sign in to vote'}
        className={cn(BUTTON_CLASS, props.userVote === false ? 'text-red-500' : IDLE_COLOR)}
      >
        <ChevronDown className="h-4 w-4" />
      </button>
    </div>
  )
}
