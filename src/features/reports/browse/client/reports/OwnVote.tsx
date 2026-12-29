import { ThumbsDown, ThumbsUp } from 'lucide-react'

interface Props {
  vote: boolean | null
}

export function OwnVote(props: Props) {
  if (props.vote === null) return null
  const Icon = props.vote ? ThumbsUp : ThumbsDown
  const label = props.vote ? 'You voted helpful' : 'You voted not helpful'
  return (
    <span title={label} className="text-accent">
      <Icon aria-hidden className="size-3.5" />
      <span className="sr-only">{label}</span>
    </span>
  )
}
