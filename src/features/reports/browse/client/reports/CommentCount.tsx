import { MessageSquare } from 'lucide-react'
import { formatCountLabel } from '@/utils/text'

interface Props {
  count: number
}

export function CommentCount(props: Props) {
  if (props.count === 0) return null

  return (
    <span className="flex items-center gap-1 text-sm">
      <MessageSquare aria-hidden className="size-3.5" />
      <span aria-hidden>{props.count.toLocaleString('en')}</span>
      <span className="sr-only">{formatCountLabel('comment', props.count)}</span>
    </span>
  )
}
