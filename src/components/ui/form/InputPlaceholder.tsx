import { Copy } from 'lucide-react'
import { cn } from '@/lib/utils'
import { copyToClipboard } from '@/utils/copyToClipboard'

interface Props {
  label: string
  value: string
  mono?: boolean
  className?: string
}

export function InputPlaceholder(props: Props) {
  return (
    <div className={cn('mb-2', props.className)}>
      <p className="mb-2 font-medium">{props.label}</p>
      <button
        type="button"
        className={cn(
          'flex min-h-12 w-full cursor-pointer items-center justify-between gap-2 rounded-field bg-well px-4 text-left shadow-sunken',
          props.mono && 'font-mono text-sm',
        )}
        onClick={() => copyToClipboard(props.value)}
      >
        <span className="truncate">{props.value}</span>
        <Copy aria-hidden className="size-4 shrink-0 text-soft" />
      </button>
    </div>
  )
}
