import { ArrowDown, ArrowUp } from 'lucide-react'

interface Props {
  value: boolean
}

export function VoteDirectionIcon(props: Props) {
  return (
    <span className="relative inline-flex">
      {props.value ? (
        <ArrowUp className="size-4 text-success" aria-hidden />
      ) : (
        <ArrowDown className="size-4 text-danger" aria-hidden />
      )}
      <span className="sr-only">{props.value ? 'Upvote' : 'Downvote'}</span>
    </span>
  )
}
