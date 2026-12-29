import { cn } from '@/lib/utils'

interface Props {
  content: string
  className: string
}

export function PlainMarkdown(props: Props) {
  return <div className={cn(props.className, 'whitespace-pre-wrap')}>{props.content}</div>
}
