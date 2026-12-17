import { ArrowDown, ArrowUp } from 'lucide-react'

interface Props {
  value: boolean
}

export function VoteDirectionIcon(props: Props) {
  return (
    <span className="relative inline-flex">
      {props.value ? (
        <ArrowUp className="h-4 w-4 text-green-600 dark:text-green-400" aria-hidden="true" />
      ) : (
        <ArrowDown className="h-4 w-4 text-red-600 dark:text-red-400" aria-hidden="true" />
      )}
      <span className="sr-only">{props.value ? 'Upvote' : 'Downvote'}</span>
    </span>
  )
}
