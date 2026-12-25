import { Copy } from 'lucide-react'
import { copyToClipboard } from '@/utils/copyToClipboard'

interface Props {
  /** Names the value, for example "SHA-256". */
  label: string
  value: string
}

/** A long value such as an ID on one line. A click copies all of it. */
export function CopyValue(props: Props) {
  return (
    <button
      type="button"
      aria-label={`Copy ${props.label}`}
      title={props.value}
      onClick={() => copyToClipboard(props.value, props.label)}
      className="ml-auto flex min-h-11 max-w-full cursor-pointer items-center justify-end gap-2 text-accent"
    >
      <span className="truncate">{props.value}</span>
      <Copy aria-hidden className="size-4 shrink-0" />
    </button>
  )
}
